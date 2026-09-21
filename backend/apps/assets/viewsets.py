from django.contrib.gis.geos import Polygon

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.organizations.models import Membership, Role

from .models import Asset, AssetPhoto
from .permissions import EDITOR_ROLES, get_project_or_403
from .serializers import (
    AssetGeoJSONSerializer,
    AssetPhotoSerializer,
    AssetPhotoWriteSerializer,
    AssetWriteSerializer,
)

def _assets_for(user):
    memberships = Membership.objects.filter(user=user)
    if memberships.filter(role=Role.SYSTEM_ADMIN).exists():
        return Asset.objects.all()
    return Asset.objects.filter(
        project__organization__memberships__user=user
    ).distinct()

def _parse_bbox(value):
    parts = value.split(",")
    if len(parts) != 4:
        raise ValidationError("bbox must be minx,miny,maxx,maxy")
    try:
        minx, miny, maxx, maxy = (float(p) for p in parts)
    except ValueError:
        raise ValidationError("bbox values must be numbers")
    if minx >= maxx or miny >= maxy:
        raise ValidationError("bbox must satisfy minx < maxx and miny < maxy")
    return Polygon.from_bbox((minx, miny, maxx, maxy))

class AssetViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = _assets_for(self.request.user).select_related(
            "project", "project__organization", "created_by"
        )
        project_id = self.request.query_params.get("project")
        if project_id:
            qs = qs.filter(project_id=project_id)
        asset_type = self.request.query_params.get("asset_type")
        if asset_type:
            qs = qs.filter(asset_type=asset_type)
        condition = self.request.query_params.get("condition")
        if condition:
            qs = qs.filter(condition=condition)
        bbox = self.request.query_params.get("bbox")
        if bbox:
            qs = qs.filter(geometry__bboverlaps=_parse_bbox(bbox))
        return qs

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return AssetWriteSerializer
        return AssetGeoJSONSerializer

    def create(self, request, *args, **kwargs):
        write = self.get_serializer(data=request.data)
        write.is_valid(raise_exception=True)
        project = write.validated_data["project"]
        get_project_or_403(project.id, request.user, allowed_roles=EDITOR_ROLES)
        instance = write.save(created_by=request.user)
        out = AssetGeoJSONSerializer(instance)
        return Response(out.data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        get_project_or_403(instance.project_id, request.user, allowed_roles=EDITOR_ROLES)
        write = AssetWriteSerializer(instance, data=request.data, partial=kwargs.get("partial", False))
        write.is_valid(raise_exception=True)
        write.save()
        out = AssetGeoJSONSerializer(instance)
        return Response(out.data)

    def perform_destroy(self, instance):
        get_project_or_403(instance.project_id, self.request.user, allowed_roles=EDITOR_ROLES)
        instance.delete()

    @action(detail=True, methods=["get", "post"])
    def photos(self, request, pk=None):
        asset = self.get_object()
        if request.method == "GET":
            serializer = AssetPhotoSerializer(
                asset.photos.all(), many=True, context={"request": request}
            )
            return Response(serializer.data)

        get_project_or_403(asset.project_id, request.user, allowed_roles=EDITOR_ROLES)
        write = AssetPhotoWriteSerializer(data=request.data)
        write.is_valid(raise_exception=True)
        photo = write.save(asset=asset, uploaded_by=request.user)
        out = AssetPhotoSerializer(photo, context={"request": request})
        return Response(out.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["delete"], url_path=r"photos/(?P<photo_id>[^/.]+)")
    def delete_photo(self, request, pk=None, photo_id=None):
        asset = self.get_object()
        get_project_or_403(asset.project_id, request.user, allowed_roles=EDITOR_ROLES)
        photo = AssetPhoto.objects.filter(pk=photo_id, asset=asset).first()
        if photo is None:
            return Response(status=status.HTTP_404_NOT_FOUND)
        if photo.image:
            photo.image.delete(save=False)
        photo.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

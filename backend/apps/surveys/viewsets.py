from django.contrib.gis.geos import Point, Polygon
from django.contrib.gis.measure import D
from rest_framework import viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated

from apps.organizations.models import Membership, Role

from .models import WORKING_SRID, ControlPoint
from .serializers import ControlPointSerializer


def _control_points_for(user):
    memberships = Membership.objects.filter(user=user)
    if memberships.filter(role=Role.SYSTEM_ADMIN).exists():
        return ControlPoint.objects.all()
    return ControlPoint.objects.filter(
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


def _parse_near(value):
    parts = value.split(",")
    if len(parts) != 2:
        raise ValidationError("near must be lng,lat")
    try:
        lng, lat = (float(p) for p in parts)
    except ValueError:
        raise ValidationError("near values must be numbers")
    return Point(lng, lat, srid=4326)


def _to_utm(point_4326):
    """Clone and reproject a 4326 point to the working projected SRID."""
    p = point_4326.clone()
    p.transform(WORKING_SRID)
    return p


class ControlPointViewSet(viewsets.ModelViewSet):
    serializer_class = ControlPointSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = _control_points_for(self.request.user).select_related(
            "project", "project__organization", "created_by"
        )

        project_code = self.request.query_params.get("project")
        if project_code:
            qs = qs.filter(project__project_code=project_code)

        bbox_param = self.request.query_params.get("bbox")
        if bbox_param:
            bbox = _parse_bbox(bbox_param)
            qs = qs.filter(geometry__bboverlaps=bbox)

        near_param = self.request.query_params.get("near")
        radius_param = self.request.query_params.get("radius")
        if near_param:
            if not radius_param:
                raise ValidationError("near requires radius in meters")
            try:
                radius_m = float(radius_param)
            except ValueError:
                raise ValidationError("radius must be a number (meters)")
            if radius_m <= 0:
                raise ValidationError("radius must be greater than zero")
            query_utm = _to_utm(_parse_near(near_param))
            qs = qs.filter(
                geometry_utm__isnull=False,
                geometry_utm__dwithin=(query_utm, D(m=radius_m)),
            )

        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

import json

from django.contrib.gis.geos import GEOSGeometry
from rest_framework import serializers
from rest_framework_gis.serializers import GeoFeatureModelSerializer

from apps.projects.models import Project

from .models import Asset, AssetPhoto


# ----------------------------------------------------------------------
# Photos
# ----------------------------------------------------------------------


class AssetPhotoSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()
    uploaded_by_username = serializers.CharField(
        source="uploaded_by.username", read_only=True, default=None
    )

    class Meta:
        model = AssetPhoto
        fields = [
            "id",
            "image_url",
            "caption",
            "kind",
            "taken_at",
            "uploaded_at",
            "uploaded_by",
            "uploaded_by_username",
        ]
        read_only_fields = fields

    def get_image_url(self, obj: AssetPhoto) -> str:
        if not obj.image:
            return ""
        url = obj.image.url
        request = self.context.get("request")
        if request is not None:
            return request.build_absolute_uri(url)
        return url


class AssetPhotoWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = AssetPhoto
        fields = ["id", "image", "caption", "kind", "taken_at"]
        read_only_fields = ["id"]


# ----------------------------------------------------------------------
# Asset — GeoJSON read
# ----------------------------------------------------------------------


class AssetPhotoSummarySerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = AssetPhoto
        fields = ["id", "image_url", "caption", "kind"]
        read_only_fields = fields

    def get_image_url(self, obj: AssetPhoto) -> str:
        if not obj.image:
            return ""
        url = obj.image.url
        request = self.context.get("request")
        if request is not None:
            return request.build_absolute_uri(url)
        return url


class AssetGeoJSONSerializer(GeoFeatureModelSerializer):
    """
    Emit a standard GeoJSON Feature for an asset. Properties are the asset's
    scalar fields plus a `photos` array.
    """

    photos = AssetPhotoSummarySerializer(many=True, read_only=True)

    class Meta:
        model = Asset
        geo_field = "geometry"
        fields = [
            "id",
            "project",
            "asset_type",
            "asset_code",
            "name",
            "description",
            "geometry_type",
            "condition",
            "owner",
            "installation_date",
            "last_inspected",
            "created_by",
            "created_at",
            "updated_at",
            "photos",
        ]


# ----------------------------------------------------------------------
# Asset — write
# ----------------------------------------------------------------------


def _projects_for(user):
    from apps.organizations.models import Membership, Role

    memberships = Membership.objects.filter(user=user)
    if memberships.filter(role=Role.SYSTEM_ADMIN).exists():
        return Project.objects.all()
    return Project.objects.filter(organization__memberships__user=user).distinct()


class AssetWriteSerializer(serializers.ModelSerializer):
    """
    Create/update an asset. `geometry` accepts a GeoJSON geometry object.
    """

    geometry = serializers.JSONField()
    project = serializers.PrimaryKeyRelatedField(
        queryset=Project.objects.none(),
    )

    class Meta:
        model = Asset
        fields = [
            "id",
            "project",
            "asset_type",
            "asset_code",
            "name",
            "description",
            "geometry",
            "condition",
            "owner",
            "installation_date",
            "last_inspected",
        ]
        read_only_fields = ["id"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request and request.user and request.user.is_authenticated:
            self.fields["project"].queryset = _projects_for(request.user)

    def validate_geometry(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("geometry must be a GeoJSON object.")
        try:
            geos = GEOSGeometry(json.dumps(value), srid=4326)
        except Exception as exc:
            raise serializers.ValidationError(f"Invalid geometry: {exc}") from exc
        if not geos.valid:
            raise serializers.ValidationError(
                f"Geometry is not valid: {getattr(geos, 'valid_reason', 'unknown')}"
            )
        return geos

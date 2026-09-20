from rest_framework_gis.serializers import GeoFeatureModelSerializer

from .models import LayerFeature


class LayerFeatureGeoJSONSerializer(GeoFeatureModelSerializer):
    """
    Emit a standard GeoJSON Feature.

    The model's `properties` field holds user attributes. Its name collides
    with the GeoJSON `properties` envelope, so DRF would nest it as
    `properties.properties`. We flatten it here so the API shape is clean.
    """

    class Meta:
        model = LayerFeature
        geo_field = "geometry"
        fields = ["id", "properties", "created_at"]
        read_only_fields = fields

    def to_representation(self, instance):
        data = super().to_representation(instance)
        outer = data.get("properties", {}) or {}
        user_props = outer.get("properties") or {}
        merged = dict(user_props)
        if "created_at" in outer:
            merged["_created_at"] = outer["created_at"]
        data["properties"] = merged
        return data

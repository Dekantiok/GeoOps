from rest_framework import serializers

from .models import ImportJob, Layer, LayerFeature


class LayerProjectSummarySerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    name = serializers.CharField(read_only=True)
    project_code = serializers.CharField(read_only=True)


class LayerSerializer(serializers.ModelSerializer):
    project_detail = LayerProjectSummarySerializer(source="project", read_only=True)
    layer_type_display = serializers.CharField(
        source="get_layer_type_display", read_only=True
    )
    geometry_type_display = serializers.CharField(
        source="get_geometry_type_display", read_only=True
    )

    class Meta:
        model = Layer
        fields = [
            "id",
            "project",
            "project_detail",
            "name",
            "description",
            "layer_type",
            "layer_type_display",
            "geometry_type",
            "geometry_type_display",
            "source",
            "crs",
            "feature_count",
            "visible",
            "opacity",
            "style_configuration",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "layer_type",
            "geometry_type",
            "crs",
            "feature_count",
            "created_at",
            "updated_at",
        ]


class LayerFeatureSerializer(serializers.ModelSerializer):
    class Meta:
        model = LayerFeature
        fields = ["id", "geometry", "properties", "created_at"]
        read_only_fields = fields


class ImportJobLayerSummarySerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    name = serializers.CharField(read_only=True)
    feature_count = serializers.IntegerField(read_only=True)


class ImportJobSerializer(serializers.ModelSerializer):
    layer_detail = ImportJobLayerSummarySerializer(source="layer", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = ImportJob
        fields = [
            "id",
            "project",
            "layer",
            "layer_detail",
            "original_filename",
            "detected_format",
            "size_bytes",
            "status",
            "status_display",
            "error_message",
            "features_imported",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

import uuid

from django.conf import settings
from django.contrib.gis.db.models import GeometryField
from django.db import models

from apps.projects.models import Project


class LayerType(models.TextChoices):
    VECTOR = "vector", "Vector"
    RASTER = "raster", "Raster"
    WMS = "wms", "WMS"
    WFS = "wfs", "WFS"
    XYZ = "xyz", "XYZ"


class GeometryType(models.TextChoices):
    POINT = "point", "Point"
    LINE_STRING = "linestring", "LineString"
    POLYGON = "polygon", "Polygon"
    MULTI_POINT = "multipoint", "MultiPoint"
    MULTI_LINE_STRING = "multilinestring", "MultiLineString"
    MULTI_POLYGON = "multipolygon", "MultiPolygon"
    GEOMETRY_COLLECTION = "geometrycollection", "GeometryCollection"
    MIXED = "mixed", "Mixed"


class ImportStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    RUNNING = "running", "Running"
    SUCCEEDED = "succeeded", "Succeeded"
    FAILED = "failed", "Failed"


class Layer(models.Model):
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name="layers",
    )
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    layer_type = models.CharField(
        max_length=16,
        choices=LayerType.choices,
        default=LayerType.VECTOR,
    )
    geometry_type = models.CharField(
        max_length=32,
        choices=GeometryType.choices,
        default=GeometryType.MIXED,
    )
    source = models.CharField(
        max_length=100,
        blank=True,
        help_text="Human-readable source, e.g. 'Field survey', 'OSM extract', 'Uploaded file'.",
    )
    crs = models.CharField(
        max_length=32,
        default="EPSG:4326",
        help_text="CRS of the stored geometries.",
    )
    feature_count = models.IntegerField(default=0)
    visible = models.BooleanField(default=True)
    opacity = models.FloatField(default=1.0)
    style_configuration = models.JSONField(default=dict, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_layers",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("project", "name")
        ordering = ["project", "name"]

    def __str__(self):
        return f"{self.project.project_code} / {self.name}"


class LayerFeature(models.Model):
    """
    A generic vector feature that belongs to a Layer. GeoJSON imports store
    their features here. Geometry is stored in EPSG:4326.
    """

    layer = models.ForeignKey(
        Layer,
        on_delete=models.CASCADE,
        related_name="features",
    )
    geometry = GeometryField(srid=4326)
    properties = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"Feature {self.pk} of {self.layer.name}"


class ImportJob(models.Model):
    """
    Tracks a single upload + import attempt. The uploaded file is written to
    the upload root on disk; the job records the outcome.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name="import_jobs",
    )
    layer = models.ForeignKey(
        Layer,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="import_jobs",
        help_text="Set when the import succeeds and creates a Layer.",
    )
    original_filename = models.CharField(max_length=255)
    detected_format = models.CharField(max_length=32, blank=True)
    stored_path = models.CharField(max_length=500, blank=True)
    size_bytes = models.BigIntegerField(default=0)
    status = models.CharField(
        max_length=16,
        choices=ImportStatus.choices,
        default=ImportStatus.PENDING,
    )
    error_message = models.TextField(blank=True)
    features_imported = models.IntegerField(default=0)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="import_jobs",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.original_filename} ({self.status})"

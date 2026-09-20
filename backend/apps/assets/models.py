import uuid

from django.conf import settings
from django.contrib.gis.db.models import GeometryField
from django.db import models

from apps.projects.models import Project


class AssetType(models.TextChoices):
    ROAD = "road", "Road"
    BRIDGE = "bridge", "Bridge"
    DRAINAGE = "drainage", "Drainage"
    BUILDING = "building", "Building"
    STREETLIGHT = "streetlight", "Streetlight"
    POWER_POLE = "power_pole", "Power Pole"
    WATER_FACILITY = "water_facility", "Water Facility"
    CONTROL_POINT = "control_point", "Survey Control Point"
    OTHER = "other", "Other"


class GeometryType(models.TextChoices):
    POINT = "point", "Point"
    LINE_STRING = "linestring", "LineString"
    POLYGON = "polygon", "Polygon"
    MULTI_POINT = "multipoint", "MultiPoint"
    MULTI_LINE_STRING = "multilinestring", "MultiLineString"
    MULTI_POLYGON = "multipolygon", "MultiPolygon"


class Condition(models.TextChoices):
    EXCELLENT = "excellent", "Excellent"
    GOOD = "good", "Good"
    FAIR = "fair", "Fair"
    POOR = "poor", "Poor"
    CRITICAL = "critical", "Critical"


class Asset(models.Model):
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name="assets",
    )
    asset_type = models.CharField(max_length=32, choices=AssetType.choices)
    asset_code = models.CharField(
        max_length=64,
        help_text="Stable identifier within the project, e.g. 'RD-001'.",
    )
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)

    geometry = GeometryField(srid=4326)
    geometry_type = models.CharField(
        max_length=32,
        choices=GeometryType.choices,
        help_text="Set automatically on save from the geometry's type.",
    )

    condition = models.CharField(
        max_length=16,
        choices=Condition.choices,
        default=Condition.GOOD,
    )
    owner = models.CharField(max_length=200, blank=True)
    installation_date = models.DateField(null=True, blank=True)
    last_inspected = models.DateTimeField(null=True, blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_assets",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("project", "asset_code")
        ordering = ["project", "asset_type", "asset_code"]
        indexes = [
            models.Index(fields=["project", "asset_type"]),
            models.Index(fields=["project", "condition"]),
        ]

    def save(self, *args, **kwargs):
        if self.geometry is not None:
            self.geometry_type = self.geometry.geom_type.lower()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.asset_code} — {self.name}"


class PhotoKind(models.TextChoices):
    OVERVIEW = "overview", "Overview"
    DEFECT = "defect", "Defect"
    REFERENCE = "reference", "Reference"
    OTHER = "other", "Other"


def asset_photo_upload_path(instance: "AssetPhoto", filename: str) -> str:
    """
    Upload path for asset photos. The extension is taken from the original
    filename; the basename is replaced with a UUID to prevent collisions and
    to strip any client-supplied path components.
    """
    ext = ""
    if "." in filename:
        ext = "." + filename.rsplit(".", 1)[1].lower()
        # Only allow a conservative set of image extensions.
        if ext not in {".jpg", ".jpeg", ".png", ".webp", ".heic"}:
            ext = ""
    return f"asset_photos/{instance.asset.project_id}/{instance.asset_id}/{uuid.uuid4()}{ext}"


class AssetPhoto(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    asset = models.ForeignKey(
        Asset,
        on_delete=models.CASCADE,
        related_name="photos",
    )
    image = models.ImageField(upload_to=asset_photo_upload_path)
    caption = models.CharField(max_length=200, blank=True)
    kind = models.CharField(
        max_length=16,
        choices=PhotoKind.choices,
        default=PhotoKind.OVERVIEW,
    )
    taken_at = models.DateTimeField(null=True, blank=True)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="uploaded_asset_photos",
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-uploaded_at"]

    def __str__(self):
        return f"Photo {self.pk} for {self.asset.asset_code}"

from django.conf import settings
from django.contrib.gis.db.models import PointField
from django.db import models

from apps.projects.models import Project


WORKING_SRID = 32632  # UTM zone 32N — meters, correct for Nigeria


class ControlPoint(models.Model):
    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name="control_points",
    )
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=50)
    geometry = PointField(srid=4326)
    geometry_utm = PointField(
        srid=WORKING_SRID,
        null=True,
        blank=True,
        help_text="Derived from geometry. Used for meter-accurate distance queries.",
    )
    elevation = models.FloatField(null=True, blank=True, help_text="Meters above ellipsoid.")
    horizontal_accuracy = models.FloatField(
        null=True,
        blank=True,
        help_text="Meters. Reported by the GNSS receiver.",
    )
    vertical_accuracy = models.FloatField(
        null=True,
        blank=True,
        help_text="Meters. Reported by the GNSS receiver.",
    )
    description = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_control_points",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("project", "code")
        ordering = ["project", "name"]

    def save(self, *args, **kwargs):
        if self.geometry is not None:
            projected = self.geometry.clone()
            projected.transform(WORKING_SRID)
            self.geometry_utm = projected
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.code} — {self.name}"

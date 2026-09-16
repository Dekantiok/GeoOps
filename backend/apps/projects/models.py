from django.conf import settings
from django.db import models

from apps.organizations.models import Organization


class ProjectStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    ACTIVE = "active", "Active"
    COMPLETED = "completed", "Completed"
    ARCHIVED = "archived", "Archived"


class Project(models.Model):
    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="projects",
    )
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    project_code = models.CharField(max_length=50)
    default_crs = models.CharField(
        max_length=32,
        default="EPSG:4326",
        help_text="Default coordinate reference system, e.g. EPSG:4326 or EPSG:32632.",
    )
    status = models.CharField(
        max_length=16,
        choices=ProjectStatus.choices,
        default=ProjectStatus.DRAFT,
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_projects",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # area_of_interest is a PolygonField, introduced in Phase 5.

    class Meta:
        unique_together = ("organization", "project_code")
        ordering = ["organization", "name"]

    def __str__(self):
        return f"{self.project_code} — {self.name}"

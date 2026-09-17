from rest_framework import serializers
from rest_framework_gis.serializers import GeoFeatureModelSerializer

from apps.organizations.models import Membership, Role
from apps.projects.models import Project

from .models import ControlPoint


def _projects_for(user):
    """Projects belonging to organizations the user is a member of."""
    memberships = Membership.objects.filter(user=user)
    if memberships.filter(role=Role.SYSTEM_ADMIN).exists():
        return Project.objects.all()
    return Project.objects.filter(organization__memberships__user=user).distinct()


class ControlPointSerializer(GeoFeatureModelSerializer):
    project = serializers.PrimaryKeyRelatedField(
        queryset=Project.objects.none(),  # replaced per-request in __init__
    )
    project_code = serializers.CharField(source="project.project_code", read_only=True)
    created_by_username = serializers.CharField(
        source="created_by.username", read_only=True, default=None
    )

    class Meta:
        model = ControlPoint
        geo_field = "geometry"
        fields = [
            "id",
            "project",
            "project_code",
            "name",
            "code",
            "geometry",
            "elevation",
            "horizontal_accuracy",
            "vertical_accuracy",
            "description",
            "created_by",
            "created_by_username",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_by", "created_at", "updated_at"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request and request.user and request.user.is_authenticated:
            self.fields["project"].queryset = _projects_for(request.user)

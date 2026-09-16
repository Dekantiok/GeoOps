from rest_framework import serializers

from apps.organizations.models import Membership, Organization, Role

from .models import Project


class ProjectOrganizationSummarySerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    name = serializers.CharField(read_only=True)
    slug = serializers.SlugField(read_only=True)


def _organizations_for(user):
    memberships = Membership.objects.filter(user=user)
    if memberships.filter(role=Role.SYSTEM_ADMIN).exists():
        return Organization.objects.all()
    return Organization.objects.filter(memberships__user=user).distinct()


class ProjectSerializer(serializers.ModelSerializer):
    organization = serializers.SlugRelatedField(
        slug_field="slug",
        queryset=Organization.objects.none(),
    )
    organization_detail = ProjectOrganizationSummarySerializer(
        source="organization",
        read_only=True,
    )
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    created_by_username = serializers.CharField(
        source="created_by.username",
        read_only=True,
        default=None,
    )

    class Meta:
        model = Project
        fields = [
            "id",
            "organization",
            "organization_detail",
            "name",
            "description",
            "project_code",
            "default_crs",
            "status",
            "status_display",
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
            self.fields["organization"].queryset = _organizations_for(request.user)

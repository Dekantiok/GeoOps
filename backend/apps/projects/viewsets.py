from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from apps.organizations.models import Membership, Role
from apps.organizations.permissions import CanManageProjects

from .models import Project
from .serializers import ProjectSerializer


def _projects_for(user):
    """Return projects belonging to organizations the user can see."""
    memberships = Membership.objects.filter(user=user)
    if memberships.filter(role=Role.SYSTEM_ADMIN).exists():
        return Project.objects.all()
    return Project.objects.filter(organization__memberships__user=user).distinct()


class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = _projects_for(self.request.user).select_related("organization", "created_by")
        org_slug = self.request.query_params.get("organization")
        if org_slug:
            qs = qs.filter(organization__slug=org_slug)
        return qs

    def get_permissions(self):
        if self.action in {"update", "partial_update", "destroy"}:
            return [IsAuthenticated(), CanManageProjects()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

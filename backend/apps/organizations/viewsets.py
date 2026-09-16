from django.db import transaction
from django.db.models import Count
from rest_framework import viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated

from .models import Membership, Organization, Role
from .permissions import (
    CanManageMembers,
    IsOrganizationAdmin,
    IsOrganizationMember,
)
from .serializers import (
    MembershipSerializer,
    MembershipWriteSerializer,
    OrganizationSerializer,
)


def _organizations_for(user):
    """Return the queryset of organizations the user may see."""
    memberships = Membership.objects.filter(user=user)
    if memberships.filter(role=Role.SYSTEM_ADMIN).exists():
        return Organization.objects.all()
    return Organization.objects.filter(memberships__user=user).distinct()


class OrganizationViewSet(viewsets.ModelViewSet):
    serializer_class = OrganizationSerializer
    lookup_field = "slug"
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return _organizations_for(self.request.user).annotate(
            member_count=Count("memberships", distinct=True)
        )

    def get_permissions(self):
        if self.action in {"update", "partial_update", "destroy"}:
            return [IsAuthenticated(), IsOrganizationAdmin()]
        if self.action == "retrieve":
            return [IsAuthenticated(), IsOrganizationMember()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        with transaction.atomic():
            org = serializer.save()
            Membership.objects.create(
                user=self.request.user,
                organization=org,
                role=Role.ORG_ADMIN,
            )

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "request": self.request}


class MembershipViewSet(viewsets.ModelViewSet):
    serializer_class = MembershipSerializer
    permission_classes = [IsAuthenticated]

    def get_organization(self):
        slug = self.kwargs["organization_slug"]
        return _organizations_for(self.request.user).filter(slug=slug).first()

    def get_queryset(self):
        org = self.get_organization()
        if org is None:
            return Membership.objects.none()
        return Membership.objects.filter(organization=org).select_related(
            "user", "organization"
        )

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return MembershipWriteSerializer
        return MembershipSerializer

    def get_permissions(self):
        if self.action in {"create", "update", "partial_update", "destroy"}:
            return [IsAuthenticated(), CanManageMembers()]
        return [IsAuthenticated(), IsOrganizationMember()]

    def perform_create(self, serializer):
        org = self.get_organization()
        if org is None:
            raise PermissionDenied("You are not a member of this organization.")
        serializer.save(organization=org)

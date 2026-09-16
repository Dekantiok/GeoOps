from rest_framework.permissions import BasePermission

from .models import Membership, Organization, Role


def get_user_role(user, organization):
    if not user or not user.is_authenticated:
        return None

    memberships = Membership.objects.filter(user=user).select_related("organization")

    for m in memberships:
        if m.role == Role.SYSTEM_ADMIN:
            return Role.SYSTEM_ADMIN

    for m in memberships:
        if m.organization_id == organization.id:
            return m.role

    return None


def user_is_member(user, organization):
    return get_user_role(user, organization) is not None


def _organization_from_view(view):
    """Resolve the target organization from URL kwargs or request body."""
    slug = view.kwargs.get("organization_slug")
    if slug:
        return Organization.objects.filter(slug=slug).first()
    return None


class IsOrganizationMember(BasePermission):
    message = "You are not a member of this organization."

    def has_object_permission(self, request, view, obj):
        org = getattr(obj, "organization", obj)
        return user_is_member(request.user, org)


class IsOrganizationAdmin(BasePermission):
    message = "You must be an organization administrator."

    def has_object_permission(self, request, view, obj):
        org = getattr(obj, "organization", obj)
        role = get_user_role(request.user, org)
        return role in {Role.ORG_ADMIN, Role.SYSTEM_ADMIN}


def HasOrganizationRole(*allowed_roles):
    allowed = set(allowed_roles) | {Role.SYSTEM_ADMIN}

    class _HasOrganizationRole(BasePermission):
        message = "You do not have permission to perform this action in this organization."

        def has_permission(self, request, view):
            org = _organization_from_view(view)
            if org is None:
                return True  # let the view's queryset filtering handle it
            role = get_user_role(request.user, org)
            return role in allowed

        def has_object_permission(self, request, view, obj):
            org = getattr(obj, "organization", obj)
            role = get_user_role(request.user, org)
            return role in allowed

    _HasOrganizationRole.__name__ = (
        "HasOrganizationRole_" + "_".join(sorted(allowed_roles))
    )
    return _HasOrganizationRole


CanManageProjects = HasOrganizationRole(Role.ORG_ADMIN, Role.GIS_MANAGER)
CanManageMembers = HasOrganizationRole(Role.ORG_ADMIN)
CanEditProjectContent = HasOrganizationRole(Role.ORG_ADMIN, Role.GIS_MANAGER)

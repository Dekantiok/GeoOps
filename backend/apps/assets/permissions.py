from rest_framework.exceptions import PermissionDenied

from apps.organizations.models import Role
from apps.organizations.permissions import get_user_role
from apps.projects.models import Project


MANAGER_ROLES = {Role.ORG_ADMIN, Role.GIS_MANAGER, Role.SYSTEM_ADMIN}
EDITOR_ROLES = MANAGER_ROLES | {Role.SURVEYOR}


def get_project_or_403(project_id: int, user, allowed_roles=None) -> Project:
    project = Project.objects.select_related("organization").filter(pk=project_id).first()
    if project is None:
        raise PermissionDenied("Project not found.")
    role = get_user_role(user, project.organization)
    allowed = allowed_roles or MANAGER_ROLES
    if role not in allowed:
        raise PermissionDenied("You do not have permission in this project.")
    return project

"""
Layer permissions.

Layers belong to a project. A user may read a layer if they can read the
project's organization. A user may write a layer if they have GIS_MANAGER
or ORG_ADMIN in that organization (Spec 17).
"""

from rest_framework.exceptions import PermissionDenied

from apps.organizations.models import Role
from apps.organizations.permissions import get_user_role
from apps.projects.models import Project


MANAGER_ROLES = {Role.ORG_ADMIN, Role.GIS_MANAGER, Role.SYSTEM_ADMIN}


def get_project_or_403(project_id: int, user) -> Project:
    """
    Return the project if the user may manage its layers, else raise 403.
    """
    project = (
        Project.objects.select_related("organization").filter(pk=project_id).first()
    )
    if project is None:
        raise PermissionDenied("Project not found.")

    role = get_user_role(user, project.organization)
    if role not in MANAGER_ROLES:
        raise PermissionDenied(
            "You must be a GIS Manager or Organization Administrator "
            "to manage layers in this project."
        )
    return project

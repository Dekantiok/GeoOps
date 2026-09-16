from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .viewsets import MembershipViewSet, OrganizationViewSet

org_router = DefaultRouter()
org_router.register(r"", OrganizationViewSet, basename="organization")

member_router = DefaultRouter()
member_router.register(r"", MembershipViewSet, basename="membership")

urlpatterns = [
    path(
        "<slug:organization_slug>/members/",
        include(member_router.urls),
    ),
    path("", include(org_router.urls)),
]

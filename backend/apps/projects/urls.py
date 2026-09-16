from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .viewsets import ProjectViewSet

router = DefaultRouter()
router.register(r"", ProjectViewSet, basename="project")

urlpatterns = [
    path("", include(router.urls)),
]

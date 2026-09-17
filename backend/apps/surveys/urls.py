from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .viewsets import ControlPointViewSet

router = DefaultRouter()
router.register(r"", ControlPointViewSet, basename="control-point")

urlpatterns = [
    path("", include(router.urls)),
]

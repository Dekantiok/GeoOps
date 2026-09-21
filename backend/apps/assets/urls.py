from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .viewsets import AssetViewSet

router = DefaultRouter()
router.register(r"", AssetViewSet, basename="asset")

urlpatterns = [
    path("", include(router.urls)),
]

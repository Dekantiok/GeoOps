from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .viewsets import ImportGeoJSONView, LayerViewSet

router = DefaultRouter()
router.register(r"", LayerViewSet, basename="layer")

urlpatterns = [
    path("import/", ImportGeoJSONView.as_view(), name="layer-import"),
    path("", include(router.urls)),
]

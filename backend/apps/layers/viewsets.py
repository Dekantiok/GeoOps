import uuid
from pathlib import Path

from django.conf import settings
from django.db import transaction
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.organizations.models import Membership, Role
from apps.projects.models import Project

from .models import ImportJob, ImportStatus, Layer, LayerFeature, LayerType
from .permissions import get_project_or_403
from .serializers import ImportJobSerializer, LayerSerializer
from .serializers_geojson import LayerFeatureGeoJSONSerializer
from .services.importer import LayerImportError, import_geojson
from .services.upload_validation import UploadValidationError, validate_upload


def _layers_for(user):
    """Layers belonging to projects in organizations the user can see."""
    memberships = Membership.objects.filter(user=user)
    if memberships.filter(role=Role.SYSTEM_ADMIN).exists():
        return Layer.objects.all()
    return Layer.objects.filter(
        project__organization__memberships__user=user
    ).distinct()


class LayerViewSet(viewsets.ModelViewSet):
    serializer_class = LayerSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = _layers_for(self.request.user).select_related("project", "project__organization")
        project_id = self.request.query_params.get("project")
        if project_id:
            qs = qs.filter(project_id=project_id)
        return qs

    def get_serializer_class(self):
        return LayerSerializer

    def perform_update(self, serializer):
        # Only managers of the project's org may modify a layer.
        instance = self.get_object()
        get_project_or_403(instance.project_id, self.request.user)
        serializer.save()

    def perform_destroy(self, instance):
        get_project_or_403(instance.project_id, self.request.user)
        instance.delete()


    @action(detail=True, methods=["get"])
    def features(self, request, pk=None):
        """
        Return a GeoJSON FeatureCollection for this layer's features.
        """
        layer = self.get_object()
        qs = LayerFeature.objects.filter(layer=layer).order_by("id")
        serializer = LayerFeatureGeoJSONSerializer(qs, many=True)
        return Response(serializer.data)

class ImportGeoJSONView(APIView):
    """
    POST /api/v1/layers/import/

    Multipart form fields:
      project  (int)  - project id to attach the layer to
      name     (str)  - layer name
      file     (file) - the GeoJSON file

    Synchronous import. Returns the ImportJob.
    """

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        project_field = request.data.get("project")
        name = (request.data.get("name") or "").strip()
        uploaded = request.FILES.get("file")

        if not project_field:
            raise ValidationError({"project": "This field is required."})
        try:
            project_id = int(project_field)
        except (TypeError, ValueError):
            raise ValidationError({"project": "Must be an integer."})

        if not name:
            raise ValidationError({"name": "This field is required."})
        if len(name) > 200:
            raise ValidationError({"name": "Must be 200 characters or fewer."})

        if uploaded is None:
            raise ValidationError({"file": "This field is required."})

        # Authorization: project must be visible to the user and user must
        # have manager rights in the project's organization.
        project = get_project_or_403(project_id, request.user)

        # Validate the upload metadata.
        try:
            validated = validate_upload(
                filename=uploaded.name,
                content_type=uploaded.content_type,
                size_bytes=uploaded.size,
            )
        except UploadValidationError as exc:
            raise ValidationError({"file": str(exc)})

        # Duplicate layer names within a project are not allowed.
        if Layer.objects.filter(project=project, name=name).exists():
            raise ValidationError(
                {"name": f"A layer named `{name}` already exists in this project."}
            )

        # Persist the file to disk under a random name.
        import_root = Path(settings.GEOOPS_UPLOAD_ROOT) / "imports"
        import_root.mkdir(parents=True, exist_ok=True)
        stored_name = f"{uuid.uuid4()}{validated.extension}"
        stored_path = import_root / stored_name

        with stored_path.open("wb") as fh:
            for chunk in uploaded.chunks():
                fh.write(chunk)

        # Create the job and layer, then run the importer.
        job = ImportJob.objects.create(
            project=project,
            original_filename=validated.original_filename,
            detected_format=validated.detected_format,
            stored_path=str(stored_path),
            size_bytes=validated.size_bytes,
            status=ImportStatus.RUNNING,
            created_by=request.user,
        )

        layer = Layer.objects.create(
            project=project,
            name=name,
            layer_type=LayerType.VECTOR,
            source=f"Imported from {validated.original_filename}",
            crs="EPSG:4326",
            created_by=request.user,
        )

        try:
            with transaction.atomic():
                result = import_geojson(stored_path, layer)
        except LayerImportError as exc:
            job.status = ImportStatus.FAILED
            job.error_message = str(exc)
            job.save(update_fields=["status", "error_message", "updated_at"])
            layer.delete()
            return Response(
                ImportJobSerializer(job).data,
                status=status.HTTP_400_BAD_REQUEST,
            )

        job.status = ImportStatus.SUCCEEDED
        job.layer = layer
        job.features_imported = result.features_imported
        job.save(
            update_fields=[
                "status",
                "layer",
                "features_imported",
                "updated_at",
            ]
        )

        return Response(
            ImportJobSerializer(job).data,
            status=status.HTTP_201_CREATED,
        )

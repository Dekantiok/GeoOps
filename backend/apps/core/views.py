from django.db import connection
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.response import Response


@extend_schema(
    summary="Health check",
    description=(
        "Returns the operational status of the API and its database connection. "
        "Reports the live PostGIS version. No authentication required."
    ),
    responses={
        200: OpenApiResponse(description="Service healthy."),
        503: OpenApiResponse(description="Database unreachable."),
    },
    auth=[],
)
@api_view(["GET"])
@authentication_classes([])
@permission_classes([])
def health(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT PostGIS_Version();")
            postgis_version = cursor.fetchone()[0]
        return Response(
            {
                "status": "ok",
                "database": "connected",
                "postgis": postgis_version,
            }
        )
    except Exception as exc:
        return Response(
            {"status": "error", "detail": str(exc)},
            status=503,
        )

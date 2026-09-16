from django.db import connection
from django.http import JsonResponse


def health(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT PostGIS_Version();")
            postgis_version = cursor.fetchone()[0]
        return JsonResponse(
            {
                "status": "ok",
                "database": "connected",
                "postgis": postgis_version,
            }
        )
    except Exception as exc:
        return JsonResponse(
            {"status": "error", "detail": str(exc)},
            status=503,
        )

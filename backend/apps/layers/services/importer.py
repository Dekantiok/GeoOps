"""
GeoJSON import service for the layers app.

Design:
- Pure Python. No DRF, no request objects. Testable in isolation.
- Fails loudly and specifically. If we cannot understand a file, we raise
  LayerImportError with a message that tells the caller exactly what is wrong.
- Never guesses CRS. GeoJSON defaults to CRS84 (lng/lat WGS84). If a file
  carries a `crs` member naming anything else, we reject it rather than
  silently transforming.
- All-or-nothing. A file either imports fully or leaves the database
  unchanged.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from django.contrib.gis.geos import GEOSGeometry
from django.db import transaction

from apps.layers.models import GeometryType, Layer, LayerFeature


# Accepted GeoJSON `crs` member values for EPSG:4326 / CRS84.
_ACCEPTED_CRS_NAMES = {
    "urn:ogc:def:crs:OGC:1.3:CRS84",
    "urn:ogc:def:crs:OGC:2:84",
    "urn:ogc:def:crs:EPSG::4326",
    "EPSG:4326",
    "CRS84",
    "OGC:CRS84",
}

# Map GeoJSON geometry `type` to our GeometryType enum.
_GEOMETRY_TYPE_MAP = {
    "Point": GeometryType.POINT,
    "LineString": GeometryType.LINE_STRING,
    "Polygon": GeometryType.POLYGON,
    "MultiPoint": GeometryType.MULTI_POINT,
    "MultiLineString": GeometryType.MULTI_LINE_STRING,
    "MultiPolygon": GeometryType.MULTI_POLYGON,
    "GeometryCollection": GeometryType.GEOMETRY_COLLECTION,
}


class LayerImportError(Exception):
    """Raised when an import cannot proceed. Message is user-facing."""


@dataclass
class ImportResult:
    features_imported: int
    geometry_types: set[str] = field(default_factory=set)
    warnings: list[str] = field(default_factory=list)

    @property
    def detected_geometry_type(self) -> str:
        if len(self.geometry_types) == 0:
            return GeometryType.MIXED
        if len(self.geometry_types) == 1:
            return next(iter(self.geometry_types))
        return GeometryType.MIXED


def import_geojson(path: Path, layer: Layer) -> ImportResult:
    """
    Parse a GeoJSON file at `path` and write its features into `layer`.

    Raises LayerImportError on any parse, structure, CRS, or geometry problem.
    On success, returns an ImportResult.
    """
    if not path.exists():
        raise LayerImportError(f"File not found: {path}")

    try:
        with path.open("r", encoding="utf-8") as fh:
            data = json.load(fh)
    except json.JSONDecodeError as exc:
        raise LayerImportError(f"Invalid JSON: {exc.msg} at line {exc.lineno}") from exc

    if not isinstance(data, dict):
        raise LayerImportError("Top-level GeoJSON must be a JSON object.")

    _check_crs(data)

    features = _normalize_to_features(data)
    if not features:
        raise LayerImportError("No features found in the file.")

    result = ImportResult(features_imported=0)

    with transaction.atomic():
        LayerFeature.objects.filter(layer=layer).delete()

        to_create: list[LayerFeature] = []
        for idx, feat in enumerate(features):
            if not isinstance(feat, dict):
                raise LayerImportError(f"Feature {idx}: not a JSON object.")
            if feat.get("type") != "Feature":
                raise LayerImportError(f"Feature {idx}: `type` must be 'Feature'.")

            geom_obj = feat.get("geometry")
            if geom_obj is None:
                raise LayerImportError(f"Feature {idx}: missing geometry.")

            geos = _parse_geometry(geom_obj, idx)

            properties = feat.get("properties") or {}
            if not isinstance(properties, dict):
                raise LayerImportError(f"Feature {idx}: `properties` must be an object or null.")

            to_create.append(
                LayerFeature(layer=layer, geometry=geos, properties=properties)
            )
            result.geometry_types.add(geos.geom_type.lower())

        LayerFeature.objects.bulk_create(to_create)
        result.features_imported = len(to_create)

        layer.feature_count = result.features_imported
        layer.geometry_type = result.detected_geometry_type
        layer.save(update_fields=["feature_count", "geometry_type", "updated_at"])

    return result


def _check_crs(data: dict[str, Any]) -> None:
    """
    Reject files that explicitly declare a CRS we do not support.

    Absence of a `crs` member is fine — GeoJSON defaults to CRS84.
    """
    crs = data.get("crs")
    if crs is None:
        return

    if not isinstance(crs, dict):
        raise LayerImportError("`crs` member must be an object if present.")

    # The old GeoJSON spec used `crs.properties.name`. Some tools also emit
    # `crs.properties.href` or a bare string.
    props = crs.get("properties") or {}
    name = props.get("name") or props.get("href") or crs.get("name") or ""

    if not isinstance(name, str):
        raise LayerImportError("Could not read CRS name from `crs` member.")

    if name not in _ACCEPTED_CRS_NAMES:
        raise LayerImportError(
            f"Unsupported CRS `{name}`. GeoOps imports only CRS84 / EPSG:4326 "
            "GeoJSON. Reproject the file to WGS84 and try again."
        )


def _normalize_to_features(data: dict[str, Any]) -> list[dict[str, Any]]:
    """
    Return a list of GeoJSON Feature dicts regardless of input shape.

    Accepts FeatureCollection, Feature, or a bare geometry.
    """
    obj_type = data.get("type")

    if obj_type == "FeatureCollection":
        features = data.get("features")
        if not isinstance(features, list):
            raise LayerImportError("FeatureCollection must have a `features` array.")
        return features

    if obj_type == "Feature":
        return [data]

    if obj_type in _GEOMETRY_TYPE_MAP:
        # A bare geometry. Wrap it as a feature with empty properties.
        return [{"type": "Feature", "geometry": data, "properties": {}}]

    raise LayerImportError(
        f"Unsupported top-level `type` `{obj_type}`. "
        "Expected FeatureCollection, Feature, or a geometry."
    )


def _parse_geometry(geom_obj: Any, idx: int) -> GEOSGeometry:
    """
    Parse and validate a GeoJSON geometry. Return a GEOSGeometry with SRID 4326.
    """
    if not isinstance(geom_obj, dict):
        raise LayerImportError(f"Feature {idx}: geometry must be an object.")

    geom_type = geom_obj.get("type")
    if geom_type not in _GEOMETRY_TYPE_MAP:
        raise LayerImportError(f"Feature {idx}: unsupported geometry type `{geom_type}`.")

    try:
        geos = GEOSGeometry(json.dumps(geom_obj), srid=4326)
    except Exception as exc:
        raise LayerImportError(f"Feature {idx}: invalid geometry ({exc}).") from exc

    if not geos.valid:
        reason = getattr(geos, "valid_reason", "unknown")
        raise LayerImportError(f"Feature {idx}: geometry is not valid ({reason}).")

    return geos

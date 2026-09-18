import json
from pathlib import Path

import pytest

from apps.layers.models import GeometryType, Layer, LayerFeature, LayerType
from apps.layers.services.importer import LayerImportError, import_geojson


@pytest.fixture
def project(db, django_user_model):
    from apps.organizations.models import Membership, Organization, Role
    from apps.projects.models import Project

    user = django_user_model.objects.create_user(username="importer", password="x")
    org = Organization.objects.create(name="Test Org", slug="test-org")
    Membership.objects.create(user=user, organization=org, role=Role.ORG_ADMIN)
    return Project.objects.create(
        organization=org,
        name="Test Project",
        project_code="TEST-001",
        created_by=user,
    )


@pytest.fixture
def layer(db, project):
    return Layer.objects.create(
        project=project,
        name="Test Layer",
        layer_type=LayerType.VECTOR,
        source="test",
    )


def write_geojson(tmp_path: Path, payload) -> Path:
    """Write a payload (dict or str) to a temp .geojson file and return the path."""
    path = tmp_path / "input.geojson"
    if isinstance(payload, str):
        path.write_text(payload, encoding="utf-8")
    else:
        path.write_text(json.dumps(payload), encoding="utf-8")
    return path


# ---------- Success paths ----------


@pytest.mark.django_db
def test_imports_feature_collection_of_points(tmp_path, layer):
    payload = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {"name": "A"},
                "geometry": {"type": "Point", "coordinates": [7.49, 9.06]},
            },
            {
                "type": "Feature",
                "properties": {"name": "B"},
                "geometry": {"type": "Point", "coordinates": [7.50, 9.07]},
            },
        ],
    }
    result = import_geojson(write_geojson(tmp_path, payload), layer)

    assert result.features_imported == 2
    assert result.detected_geometry_type == GeometryType.POINT
    assert LayerFeature.objects.filter(layer=layer).count() == 2

    layer.refresh_from_db()
    assert layer.feature_count == 2
    assert layer.geometry_type == GeometryType.POINT


@pytest.mark.django_db
def test_imports_single_feature(tmp_path, layer):
    payload = {
        "type": "Feature",
        "properties": {"name": "Solo"},
        "geometry": {"type": "Point", "coordinates": [7.49, 9.06]},
    }
    result = import_geojson(write_geojson(tmp_path, payload), layer)
    assert result.features_imported == 1


@pytest.mark.django_db
def test_imports_bare_geometry(tmp_path, layer):
    payload = {"type": "Point", "coordinates": [7.49, 9.06]}
    result = import_geojson(write_geojson(tmp_path, payload), layer)
    assert result.features_imported == 1
    feat = LayerFeature.objects.get(layer=layer)
    assert feat.properties == {}


@pytest.mark.django_db
def test_imports_polygon(tmp_path, layer):
    payload = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {"name": "Square"},
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [7.49, 9.06],
                            [7.50, 9.06],
                            [7.50, 9.07],
                            [7.49, 9.07],
                            [7.49, 9.06],
                        ]
                    ],
                },
            }
        ],
    }
    result = import_geojson(write_geojson(tmp_path, payload), layer)
    assert result.features_imported == 1
    assert result.detected_geometry_type == GeometryType.POLYGON


@pytest.mark.django_db
def test_mixed_geometry_types_detected_as_mixed(tmp_path, layer):
    payload = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {},
                "geometry": {"type": "Point", "coordinates": [7.49, 9.06]},
            },
            {
                "type": "Feature",
                "properties": {},
                "geometry": {
                    "type": "LineString",
                    "coordinates": [[7.49, 9.06], [7.50, 9.07]],
                },
            },
        ],
    }
    result = import_geojson(write_geojson(tmp_path, payload), layer)
    assert result.features_imported == 2
    assert result.detected_geometry_type == GeometryType.MIXED


@pytest.mark.django_db
def test_reimport_replaces_existing_features(tmp_path, layer):
    payload = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {},
                "geometry": {"type": "Point", "coordinates": [7.49, 9.06]},
            }
        ],
    }
    path = write_geojson(tmp_path, payload)
    import_geojson(path, layer)
    import_geojson(path, layer)
    assert LayerFeature.objects.filter(layer=layer).count() == 1


# ---------- Failure paths ----------


@pytest.mark.django_db
def test_missing_file_raises(tmp_path, layer):
    with pytest.raises(LayerImportError, match="File not found"):
        import_geojson(tmp_path / "nope.geojson", layer)


@pytest.mark.django_db
def test_invalid_json_raises(tmp_path, layer):
    with pytest.raises(LayerImportError, match="Invalid JSON"):
        import_geojson(write_geojson(tmp_path, "{ not json"), layer)


@pytest.mark.django_db
def test_top_level_not_object_raises(tmp_path, layer):
    with pytest.raises(LayerImportError, match="must be a JSON object"):
        import_geojson(write_geojson(tmp_path, "[1, 2, 3]"), layer)


@pytest.mark.django_db
def test_unsupported_top_level_type_raises(tmp_path, layer):
    payload = {"type": "SomethingElse"}
    with pytest.raises(LayerImportError, match="Unsupported top-level"):
        import_geojson(write_geojson(tmp_path, payload), layer)


@pytest.mark.django_db
def test_empty_feature_collection_raises(tmp_path, layer):
    payload = {"type": "FeatureCollection", "features": []}
    with pytest.raises(LayerImportError, match="No features found"):
        import_geojson(write_geojson(tmp_path, payload), layer)


@pytest.mark.django_db
def test_feature_with_wrong_type_raises(tmp_path, layer):
    payload = {
        "type": "FeatureCollection",
        "features": [
            {"type": "NotAFeature", "geometry": {"type": "Point", "coordinates": [0, 0]}}
        ],
    }
    with pytest.raises(LayerImportError, match="must be 'Feature'"):
        import_geojson(write_geojson(tmp_path, payload), layer)


@pytest.mark.django_db
def test_feature_without_geometry_raises(tmp_path, layer):
    payload = {
        "type": "FeatureCollection",
        "features": [{"type": "Feature", "properties": {}, "geometry": None}],
    }
    with pytest.raises(LayerImportError, match="missing geometry"):
        import_geojson(write_geojson(tmp_path, payload), layer)


@pytest.mark.django_db
def test_unsupported_geometry_type_raises(tmp_path, layer):
    payload = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {},
                "geometry": {"type": "Circle", "coordinates": [0, 0]},
            }
        ],
    }
    with pytest.raises(LayerImportError, match="unsupported geometry type"):
        import_geojson(write_geojson(tmp_path, payload), layer)


@pytest.mark.django_db
def test_invalid_geometry_raises(tmp_path, layer):
    # A self-intersecting "bowtie" polygon.
    payload = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {},
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [0, 0],
                            [2, 2],
                            [2, 0],
                            [0, 2],
                            [0, 0],
                        ]
                    ],
                },
            }
        ],
    }
    with pytest.raises(LayerImportError, match="not valid"):
        import_geojson(write_geojson(tmp_path, payload), layer)


@pytest.mark.django_db
def test_properties_not_object_raises(tmp_path, layer):
    payload = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": "not an object",
                "geometry": {"type": "Point", "coordinates": [0, 0]},
            }
        ],
    }
    with pytest.raises(LayerImportError, match="`properties` must be an object"):
        import_geojson(write_geojson(tmp_path, payload), layer)


@pytest.mark.django_db
def test_unsupported_crs_raises(tmp_path, layer):
    payload = {
        "type": "FeatureCollection",
        "crs": {
            "type": "name",
            "properties": {"name": "urn:ogc:def:crs:EPSG::32632"},
        },
        "features": [
            {
                "type": "Feature",
                "properties": {},
                "geometry": {"type": "Point", "coordinates": [334000, 1001000]},
            }
        ],
    }
    with pytest.raises(LayerImportError, match="Unsupported CRS"):
        import_geojson(write_geojson(tmp_path, payload), layer)


@pytest.mark.django_db
def test_accepted_crs_does_not_raise(tmp_path, layer):
    payload = {
        "type": "FeatureCollection",
        "crs": {
            "type": "name",
            "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"},
        },
        "features": [
            {
                "type": "Feature",
                "properties": {},
                "geometry": {"type": "Point", "coordinates": [7.49, 9.06]},
            }
        ],
    }
    result = import_geojson(write_geojson(tmp_path, payload), layer)
    assert result.features_imported == 1


@pytest.mark.django_db
def test_atomicity_leaves_no_partial_state_on_failure(tmp_path, layer):
    # First feature is valid, second is invalid. Nothing should persist.
    payload = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {},
                "geometry": {"type": "Point", "coordinates": [7.49, 9.06]},
            },
            {
                "type": "Feature",
                "properties": {},
                "geometry": {"type": "Circle", "coordinates": [0, 0]},
            },
        ],
    }
    with pytest.raises(LayerImportError):
        import_geojson(write_geojson(tmp_path, payload), layer)

    assert LayerFeature.objects.filter(layer=layer).count() == 0
    layer.refresh_from_db()
    assert layer.feature_count == 0

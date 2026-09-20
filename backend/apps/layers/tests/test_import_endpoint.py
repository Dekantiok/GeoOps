import io
import json

import pytest
from rest_framework.test import APIClient

from apps.layers.models import ImportJob, ImportStatus, Layer, LayerFeature
from apps.organizations.models import Membership, Organization, Role
from apps.projects.models import Project

pytestmark = pytest.mark.django_db


@pytest.fixture
def alice(django_user_model):
    return django_user_model.objects.create_user(username="alice", password="x")


@pytest.fixture
def bob(django_user_model):
    return django_user_model.objects.create_user(username="bob", password="x")


@pytest.fixture
def org_alice(alice):
    org = Organization.objects.create(name="Alice Co", slug="alice-co")
    Membership.objects.create(user=alice, organization=org, role=Role.ORG_ADMIN)
    return org


@pytest.fixture
def org_bob(bob):
    org = Organization.objects.create(name="Bob Co", slug="bob-co")
    Membership.objects.create(user=bob, organization=org, role=Role.ORG_ADMIN)
    return org


@pytest.fixture
def project_alice(org_alice, alice):
    return Project.objects.create(
        organization=org_alice,
        name="Alice Project",
        project_code="AL-001",
        created_by=alice,
    )


@pytest.fixture
def project_bob(org_bob, bob):
    return Project.objects.create(
        organization=org_bob,
        name="Bob Project",
        project_code="BO-001",
        created_by=bob,
    )


@pytest.fixture
def client_alice(alice):
    c = APIClient()
    c.force_authenticate(user=alice)
    return c


@pytest.fixture
def client_bob(bob):
    c = APIClient()
    c.force_authenticate(user=bob)
    return c


def geojson_file():
    payload = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {"name": "P1"},
                "geometry": {"type": "Point", "coordinates": [7.49, 9.06]},
            },
            {
                "type": "Feature",
                "properties": {"name": "P2"},
                "geometry": {"type": "Point", "coordinates": [7.50, 9.07]},
            },
        ],
    }
    buf = io.BytesIO(json.dumps(payload).encode("utf-8"))
    buf.name = "test.geojson"
    return buf


def bad_geojson_file():
    buf = io.BytesIO(b"{not valid json")
    buf.name = "bad.geojson"
    return buf


# ---------- Success ----------


def test_manager_can_import(client_alice, project_alice):
    response = client_alice.post(
        "/api/v1/layers/import/",
        {
            "project": project_alice.id,
            "name": "Imported Points",
            "file": geojson_file(),
        },
        format="multipart",
    )
    assert response.status_code == 201, response.json()
    data = response.json()
    assert data["status"] == ImportStatus.SUCCEEDED
    assert data["features_imported"] == 2
    assert data["layer"] is not None

    layer = Layer.objects.get(pk=data["layer"])
    assert layer.feature_count == 2
    assert LayerFeature.objects.filter(layer=layer).count() == 2


# ---------- Permission failures ----------


def test_non_member_cannot_import(client_bob, project_alice):
    response = client_bob.post(
        "/api/v1/layers/import/",
        {
            "project": project_alice.id,
            "name": "Hijack",
            "file": geojson_file(),
        },
        format="multipart",
    )
    assert response.status_code == 403
    assert not Layer.objects.filter(name="Hijack").exists()


def test_viewer_cannot_import(client_alice, alice, project_alice):
    # Demote Alice to VIEWER.
    Membership.objects.filter(user=alice, organization=project_alice.organization).update(
        role=Role.VIEWER
    )
    response = client_alice.post(
        "/api/v1/layers/import/",
        {
            "project": project_alice.id,
            "name": "Nope",
            "file": geojson_file(),
        },
        format="multipart",
    )
    assert response.status_code == 403


def test_unauthenticated_cannot_import(project_alice):
    response = APIClient().post(
        "/api/v1/layers/import/",
        {
            "project": project_alice.id,
            "name": "Nope",
            "file": geojson_file(),
        },
        format="multipart",
    )
    assert response.status_code == 401


# ---------- Validation failures ----------


def test_missing_project_returns_400(client_alice):
    response = client_alice.post(
        "/api/v1/layers/import/",
        {"name": "X", "file": geojson_file()},
        format="multipart",
    )
    assert response.status_code == 400


def test_missing_name_returns_400(client_alice, project_alice):
    response = client_alice.post(
        "/api/v1/layers/import/",
        {"project": project_alice.id, "file": geojson_file()},
        format="multipart",
    )
    assert response.status_code == 400


def test_missing_file_returns_400(client_alice, project_alice):
    response = client_alice.post(
        "/api/v1/layers/import/",
        {"project": project_alice.id, "name": "X"},
        format="multipart",
    )
    assert response.status_code == 400


def test_unsupported_extension_returns_400(client_alice, project_alice):
    bad = io.BytesIO(b"whatever")
    bad.name = "data.shp"
    response = client_alice.post(
        "/api/v1/layers/import/",
        {"project": project_alice.id, "name": "X", "file": bad},
        format="multipart",
    )
    assert response.status_code == 400


def test_duplicate_name_returns_400(client_alice, project_alice):
    Layer.objects.create(project=project_alice, name="Existing")
    response = client_alice.post(
        "/api/v1/layers/import/",
        {
            "project": project_alice.id,
            "name": "Existing",
            "file": geojson_file(),
        },
        format="multipart",
    )
    assert response.status_code == 400


def test_invalid_content_creates_failed_job_and_no_layer(client_alice, project_alice):
    response = client_alice.post(
        "/api/v1/layers/import/",
        {
            "project": project_alice.id,
            "name": "Broken",
            "file": bad_geojson_file(),
        },
        format="multipart",
    )
    assert response.status_code == 400
    data = response.json()
    assert data["status"] == ImportStatus.FAILED
    assert data["error_message"]
    assert not Layer.objects.filter(name="Broken").exists()

    job = ImportJob.objects.get(pk=data["id"])
    assert job.status == ImportStatus.FAILED

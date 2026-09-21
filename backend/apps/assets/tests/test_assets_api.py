import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

from apps.assets.models import Asset, AssetPhoto, AssetType, Condition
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
        organization=org_alice, name="Alice Project", project_code="AL-001", created_by=alice
    )


@pytest.fixture
def project_bob(org_bob, bob):
    return Project.objects.create(
        organization=org_bob, name="Bob Project", project_code="BO-001", created_by=bob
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


def asset_payload(project_id, code="SL-001", **overrides):
    payload = {
        "project": project_id,
        "asset_type": AssetType.STREETLIGHT,
        "asset_code": code,
        "name": "Test Asset",
        "geometry": {"type": "Point", "coordinates": [7.4913, 9.0579]},
        "condition": Condition.GOOD,
    }
    payload.update(overrides)
    return payload


# ----------------------------------------------------------------------
# CRUD
# ----------------------------------------------------------------------


def test_create_asset(client_alice, project_alice):
    response = client_alice.post(
        "/api/v1/assets/", asset_payload(project_alice.id), format="json"
    )
    assert response.status_code == 201, response.json()
    body = response.json()
    assert body["type"] == "Feature"
    assert body["geometry"]["coordinates"] == [7.4913, 9.0579]
    assert body["properties"]["asset_code"] == "SL-001"
    assert body["properties"]["geometry_type"] == "point"
    assert body["properties"]["created_by"] is not None

    assert Asset.objects.filter(asset_code="SL-001").exists()


def test_list_assets_returns_feature_collection(client_alice, project_alice):
    Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.STREETLIGHT,
        asset_code="A-1",
        name="One",
        geometry="POINT(7.49 9.06)",
    )
    response = client_alice.get(f"/api/v1/assets/?project={project_alice.id}")
    assert response.status_code == 200
    body = response.json()
    assert body["type"] == "FeatureCollection"
    assert len(body["features"]) == 1
    # Flat properties, not nested.
    assert "asset_code" in body["features"][0]["properties"]
    assert "properties" not in body["features"][0]["properties"]


def test_retrieve_asset(client_alice, project_alice):
    a = Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.STREETLIGHT,
        asset_code="A-1",
        name="One",
        geometry="POINT(7.49 9.06)",
    )
    response = client_alice.get(f"/api/v1/assets/{a.id}/")
    assert response.status_code == 200
    assert response.json()["properties"]["asset_code"] == "A-1"


def test_update_asset(client_alice, project_alice):
    a = Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.STREETLIGHT,
        asset_code="A-1",
        name="One",
        geometry="POINT(7.49 9.06)",
    )
    response = client_alice.patch(
        f"/api/v1/assets/{a.id}/",
        {"name": "Renamed", "condition": Condition.POOR},
        format="json",
    )
    assert response.status_code == 200, response.json()
    a.refresh_from_db()
    assert a.name == "Renamed"
    assert a.condition == Condition.POOR


def test_delete_asset(client_alice, project_alice):
    a = Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.STREETLIGHT,
        asset_code="A-1",
        name="One",
        geometry="POINT(7.49 9.06)",
    )
    response = client_alice.delete(f"/api/v1/assets/{a.id}/")
    assert response.status_code == 204
    assert not Asset.objects.filter(pk=a.id).exists()


# ----------------------------------------------------------------------
# Geometry validation and derivation
# ----------------------------------------------------------------------


def test_geometry_type_derived_from_polygon(client_alice, project_alice):
    polygon = {
        "type": "Polygon",
        "coordinates": [
            [[7.49, 9.06], [7.50, 9.06], [7.50, 9.07], [7.49, 9.07], [7.49, 9.06]]
        ],
    }
    payload = asset_payload(project_alice.id, code="B-1")
    payload["asset_type"] = AssetType.BUILDING
    payload["geometry"] = polygon
    response = client_alice.post("/api/v1/assets/", payload, format="json")
    assert response.status_code == 201
    assert response.json()["properties"]["geometry_type"] == "polygon"


def test_invalid_geometry_rejected(client_alice, project_alice):
    # Self-intersecting bowtie polygon.
    bowtie = {
        "type": "Polygon",
        "coordinates": [[[0, 0], [2, 2], [2, 0], [0, 2], [0, 0]]],
    }
    payload = asset_payload(project_alice.id, code="B-2")
    payload["geometry"] = bowtie
    response = client_alice.post("/api/v1/assets/", payload, format="json")
    assert response.status_code == 400
    assert not Asset.objects.filter(asset_code="B-2").exists()


def test_geometry_must_be_object(client_alice, project_alice):
    payload = asset_payload(project_alice.id, code="B-3")
    payload["geometry"] = "not an object"
    response = client_alice.post("/api/v1/assets/", payload, format="json")
    assert response.status_code == 400


# ----------------------------------------------------------------------
# Isolation
# ----------------------------------------------------------------------


def test_bob_cannot_see_alice_assets(client_bob, project_alice):
    Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.STREETLIGHT,
        asset_code="A-1",
        name="One",
        geometry="POINT(7.49 9.06)",
    )
    response = client_bob.get("/api/v1/assets/")
    assert response.status_code == 200
    assert response.json()["features"] == []


def test_bob_cannot_create_in_alice_project(client_bob, project_alice):
    response = client_bob.post(
        "/api/v1/assets/", asset_payload(project_alice.id), format="json"
    )
    assert response.status_code == 400
    assert not Asset.objects.filter(asset_code="SL-001").exists()


def test_bob_cannot_retrieve_alice_asset(client_bob, project_alice):
    a = Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.STREETLIGHT,
        asset_code="A-1",
        name="One",
        geometry="POINT(7.49 9.06)",
    )
    response = client_bob.get(f"/api/v1/assets/{a.id}/")
    assert response.status_code == 404


# ----------------------------------------------------------------------
# Permissions
# ----------------------------------------------------------------------


def test_viewer_cannot_create(client_alice, project_alice, alice):
    Membership.objects.filter(user=alice, organization=project_alice.organization).update(
        role=Role.VIEWER
    )
    response = client_alice.post(
        "/api/v1/assets/", asset_payload(project_alice.id), format="json"
    )
    assert response.status_code == 403


def test_surveyor_can_create(client_alice, project_alice, alice):
    Membership.objects.filter(user=alice, organization=project_alice.organization).update(
        role=Role.SURVEYOR
    )
    response = client_alice.post(
        "/api/v1/assets/", asset_payload(project_alice.id), format="json"
    )
    assert response.status_code == 201


def test_unauthenticated_cannot_list(project_alice):
    Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.STREETLIGHT,
        asset_code="A-1",
        name="One",
        geometry="POINT(7.49 9.06)",
    )
    response = APIClient().get("/api/v1/assets/")
    assert response.status_code == 401


# ----------------------------------------------------------------------
# Filters
# ----------------------------------------------------------------------


def test_filter_by_asset_type(client_alice, project_alice):
    Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.STREETLIGHT,
        asset_code="SL-1",
        name="Light",
        geometry="POINT(7.49 9.06)",
    )
    Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.BRIDGE,
        asset_code="BR-1",
        name="Bridge",
        geometry="POINT(7.50 9.07)",
    )
    response = client_alice.get(
        f"/api/v1/assets/?project={project_alice.id}&asset_type=bridge"
    )
    assert len(response.json()["features"]) == 1
    assert response.json()["features"][0]["properties"]["asset_code"] == "BR-1"


def test_filter_by_condition(client_alice, project_alice):
    Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.BRIDGE,
        asset_code="BR-1",
        name="Bridge",
        geometry="POINT(7.50 9.07)",
        condition=Condition.CRITICAL,
    )
    Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.BRIDGE,
        asset_code="BR-2",
        name="Bridge 2",
        geometry="POINT(7.51 9.08)",
        condition=Condition.GOOD,
    )
    response = client_alice.get(
        f"/api/v1/assets/?project={project_alice.id}&condition=critical"
    )
    assert len(response.json()["features"]) == 1


def test_filter_by_bbox(client_alice, project_alice):
    Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.STREETLIGHT,
        asset_code="IN",
        name="Inside",
        geometry="POINT(7.495 9.06)",
    )
    Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.STREETLIGHT,
        asset_code="OUT",
        name="Outside",
        geometry="POINT(8.5 10.5)",
    )
    response = client_alice.get(
        f"/api/v1/assets/?project={project_alice.id}&bbox=7.48,9.05,7.50,9.07"
    )
    codes = {f["properties"]["asset_code"] for f in response.json()["features"]}
    assert codes == {"IN"}


# ----------------------------------------------------------------------
# Photos
# ----------------------------------------------------------------------


def _png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (8, 8), color=(255, 0, 0)).save(buf, format="PNG")
    return buf.getvalue()


def test_upload_photo(client_alice, project_alice):
    a = Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.STREETLIGHT,
        asset_code="A-1",
        name="One",
        geometry="POINT(7.49 9.06)",
    )
    upload = SimpleUploadedFile("test.png", _png_bytes(), content_type="image/png")
    response = client_alice.post(
        f"/api/v1/assets/{a.id}/photos/",
        {"image": upload, "caption": "first"},
        format="multipart",
    )
    assert response.status_code == 201, response.json()
    assert AssetPhoto.objects.filter(asset=a).count() == 1
    photo = AssetPhoto.objects.get(asset=a)
    assert photo.image.name.startswith(f"asset_photos/{project_alice.id}/{a.id}/")
    photo.image.delete(save=False)


def test_list_photos(client_alice, project_alice):
    a = Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.STREETLIGHT,
        asset_code="A-1",
        name="One",
        geometry="POINT(7.49 9.06)",
    )
    photo = AssetPhoto.objects.create(asset=a, image="asset_photos/x.png")
    response = client_alice.get(f"/api/v1/assets/{a.id}/photos/")
    assert response.status_code == 200
    assert len(response.json()) == 1


def test_delete_photo(client_alice, project_alice):
    a = Asset.objects.create(
        project=project_alice,
        asset_type=AssetType.STREETLIGHT,
        asset_code="A-1",
        name="One",
        geometry="POINT(7.49 9.06)",
    )
    photo = AssetPhoto.objects.create(asset=a, image="asset_photos/x.png")
    response = client_alice.delete(f"/api/v1/assets/{a.id}/photos/{photo.id}/")
    assert response.status_code == 204
    assert not AssetPhoto.objects.filter(pk=photo.pk).exists()

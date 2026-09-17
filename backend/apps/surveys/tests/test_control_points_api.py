import pytest


@pytest.mark.django_db
def test_list_returns_geojson_feature_collection(client_alice, cp_alice):
    response = client_alice.get("/api/v1/control-points/")
    assert response.status_code == 200
    body = response.json()
    assert body["type"] == "FeatureCollection"
    assert len(body["features"]) == 1
    feature = body["features"][0]
    assert feature["type"] == "Feature"
    assert feature["geometry"]["type"] == "Point"
    assert feature["geometry"]["coordinates"] == [7.4913, 9.0579]
    assert feature["properties"]["code"] == "CP-001"


@pytest.mark.django_db
def test_create_sets_created_by_from_request(client_alice, project_alice, alice):
    response = client_alice.post(
        "/api/v1/control-points/",
        data={
            "project": project_alice.id,
            "name": "API CP",
            "code": "API-001",
            "geometry": {"type": "Point", "coordinates": [7.49, 9.06]},
        },
        format="json",
    )
    assert response.status_code == 201
    assert response.json()["properties"]["created_by"] == alice.id


@pytest.mark.django_db
def test_bob_cannot_see_alice_control_points(client_bob, cp_alice):
    response = client_bob.get("/api/v1/control-points/")
    assert response.status_code == 200
    assert response.json()["features"] == []


@pytest.mark.django_db
def test_bob_cannot_create_control_point_in_alice_project(
    client_bob, project_alice
):
    response = client_bob.post(
        "/api/v1/control-points/",
        data={
            "project": project_alice.id,
            "name": "Intrusion",
            "code": "BAD-001",
            "geometry": {"type": "Point", "coordinates": [7.49, 9.06]},
        },
        format="json",
    )
    # Either 400 (project not in queryset) or 403.
    assert response.status_code in (400, 403)


@pytest.mark.django_db
def test_unauthenticated_cannot_list(cp_alice):
    from rest_framework.test import APIClient

    response = APIClient().get("/api/v1/control-points/")
    assert response.status_code == 401

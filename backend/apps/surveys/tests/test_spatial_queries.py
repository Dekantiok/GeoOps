import pytest

from apps.surveys.models import ControlPoint
from apps.surveys.tests.conftest import make_point_east_of


@pytest.mark.django_db
def test_bbox_filter_includes_points_inside(client_alice, cp_alice):
    response = client_alice.get(
        "/api/v1/control-points/", {"bbox": "7.48,9.05,7.50,9.07"}
    )
    assert response.status_code == 200
    codes = [f["properties"]["code"] for f in response.json()["features"]]
    assert codes == ["CP-001"]


@pytest.mark.django_db
def test_bbox_filter_excludes_points_outside(client_alice, cp_alice):
    response = client_alice.get(
        "/api/v1/control-points/", {"bbox": "8.0,10.0,8.5,10.5"}
    )
    assert response.status_code == 200
    assert response.json()["features"] == []


@pytest.mark.django_db
def test_bbox_validation_rejects_bad_input(client_alice, cp_alice):
    response = client_alice.get(
        "/api/v1/control-points/", {"bbox": "not,a,bbox"}
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_near_requires_radius(client_alice, cp_alice):
    response = client_alice.get(
        "/api/v1/control-points/", {"near": "7.4913,9.0579"}
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_near_boundary_995_included_1005_excluded(client_alice, cp_alice):
    """
    Critical correctness test: a point 995 m away must be included at
    radius=1000, and a point 1005 m away must be excluded. This would
    fail under any implementation that compared degrees against meters.
    """
    pt_995 = make_point_east_of(cp_alice.geometry, 995.0)
    pt_1005 = make_point_east_of(cp_alice.geometry, 1005.0)

    ControlPoint.objects.create(
        project=cp_alice.project,
        name="Boundary 995",
        code="BND-995",
        geometry=pt_995,
    )
    ControlPoint.objects.create(
        project=cp_alice.project,
        name="Boundary 1005",
        code="BND-1005",
        geometry=pt_1005,
    )

    response = client_alice.get(
        "/api/v1/control-points/",
        {"near": "7.4913,9.0579", "radius": "1000"},
    )
    assert response.status_code == 200
    codes = {f["properties"]["code"] for f in response.json()["features"]}
    assert "BND-995" in codes
    assert "BND-1005" not in codes
    assert "CP-001" in codes


@pytest.mark.django_db
def test_near_rejects_nonpositive_radius(client_alice, cp_alice):
    response = client_alice.get(
        "/api/v1/control-points/",
        {"near": "7.4913,9.0579", "radius": "0"},
    )
    assert response.status_code == 400

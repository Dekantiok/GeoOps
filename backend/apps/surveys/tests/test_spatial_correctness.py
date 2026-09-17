import pytest
from django.contrib.gis.geos import Point

from apps.surveys.models import WORKING_SRID


@pytest.mark.django_db
def test_geometry_stored_in_4326(cp_alice):
    cp_alice.refresh_from_db()
    assert cp_alice.geometry.srid == 4326
    assert cp_alice.geometry.x == pytest.approx(7.4913, abs=1e-6)
    assert cp_alice.geometry.y == pytest.approx(9.0579, abs=1e-6)


@pytest.mark.django_db
def test_geometry_utm_auto_populated(cp_alice):
    cp_alice.refresh_from_db()
    assert cp_alice.geometry_utm is not None
    assert cp_alice.geometry_utm.srid == WORKING_SRID
    # Abuja UTM 32N eastings are in the 300k-400k range, northings ~1M.
    assert 300_000 < cp_alice.geometry_utm.x < 400_000
    assert 900_000 < cp_alice.geometry_utm.y < 1_100_000


@pytest.mark.django_db
def test_utm_column_updated_on_geometry_change(project_alice, alice):
    from apps.surveys.models import ControlPoint

    cp = ControlPoint.objects.create(
        project=project_alice,
        name="Test",
        code="TP-001",
        geometry=Point(7.4913, 9.0579, srid=4326),
        created_by=alice,
    )
    old_utm = cp.geometry_utm.clone()

    cp.geometry = Point(7.5000, 9.0600, srid=4326)
    cp.save()
    cp.refresh_from_db()

    assert cp.geometry_utm.x != old_utm.x
    assert cp.geometry_utm.y != old_utm.y
    # Still correct SRID
    assert cp.geometry_utm.srid == WORKING_SRID


@pytest.mark.django_db
def test_distance_between_two_points_is_meter_accurate(cp_alice):
    """
    Create a point exactly 500 m east of cp_alice in UTM.
    Verify the UTM distance is 500 m within a small tolerance.
    """
    from apps.surveys.models import ControlPoint
    from apps.surveys.tests.conftest import make_point_east_of

    pt_4326 = make_point_east_of(cp_alice.geometry, 500.0)
    cp2 = ControlPoint.objects.create(
        project=cp_alice.project,
        name="East 500m",
        code="CP-002",
        geometry=pt_4326,
    )
    # Both have UTM columns populated.
    dist = cp_alice.geometry_utm.distance(cp2.geometry_utm)
    assert dist == pytest.approx(500.0, abs=0.01)

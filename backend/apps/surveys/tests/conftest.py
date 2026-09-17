import pytest
from django.contrib.auth import get_user_model
from django.contrib.gis.geos import Point
from rest_framework.test import APIClient

from apps.organizations.models import Membership, Organization, Role
from apps.projects.models import Project
from apps.surveys.models import WORKING_SRID, ControlPoint

User = get_user_model()


@pytest.fixture
def alice(db):
    return User.objects.create_user(username="alice", password="alicepass1234")


@pytest.fixture
def bob(db):
    return User.objects.create_user(username="bob", password="bobpass1234")


@pytest.fixture
def org_alice(db, alice):
    org = Organization.objects.create(name="Alice Consulting", slug="alice-consulting")
    Membership.objects.create(user=alice, organization=org, role=Role.ORG_ADMIN)
    return org


@pytest.fixture
def org_bob(db, bob):
    org = Organization.objects.create(name="Bob Logistics", slug="bob-logistics")
    Membership.objects.create(user=bob, organization=org, role=Role.ORG_ADMIN)
    return org


@pytest.fixture
def project_alice(db, org_alice, alice):
    return Project.objects.create(
        organization=org_alice,
        name="Abuja Roads",
        project_code="ABJ-001",
        created_by=alice,
    )


@pytest.fixture
def project_bob(db, org_bob, bob):
    return Project.objects.create(
        organization=org_bob, name="Bob Project", project_code="BOB-001", created_by=bob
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


@pytest.fixture
def cp_alice(db, project_alice, alice):
    """Reference point in Abuja (Aso Rock) stored in 4326."""
    return ControlPoint.objects.create(
        project=project_alice,
        name="Aso Rock",
        code="CP-001",
        geometry=Point(7.4913, 9.0579, srid=4326),
        created_by=alice,
    )


def make_point_east_of(reference_4326, meters):
    """
    Return a 4326 Point that is `meters` true meters east of reference
    in the working UTM zone.
    """
    ref_utm = reference_4326.clone()
    ref_utm.transform(WORKING_SRID)
    pt_utm = Point(ref_utm.x + meters, ref_utm.y, srid=WORKING_SRID)
    pt_4326 = pt_utm.clone()
    pt_4326.transform(4326)
    return pt_4326

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.organizations.models import Membership, Organization, Role
from apps.projects.models import Project

User = get_user_model()


@pytest.fixture
def alice(db):
    return User.objects.create_user(username="alice", password="alicepass1234")


@pytest.fixture
def bob(db):
    return User.objects.create_user(username="bob", password="bobpass1234")


@pytest.fixture
def org_alice(db, alice):
    org = Organization.objects.create(
        name="Alice Consulting", slug="alice-consulting"
    )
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
def client_alice(alice):
    c = APIClient()
    c.force_authenticate(user=alice)
    return c


@pytest.fixture
def client_bob(bob):
    c = APIClient()
    c.force_authenticate(user=bob)
    return c

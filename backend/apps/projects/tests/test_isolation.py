import pytest

from apps.projects.models import Project


@pytest.mark.django_db
def test_alice_sees_only_her_projects(client_alice, project_alice, org_bob):
    Project.objects.create(
        organization=org_bob, name="Bob Project", project_code="BOB-001"
    )
    response = client_alice.get("/api/v1/projects/")
    assert response.status_code == 200
    codes = {row["project_code"] for row in response.json()}
    assert codes == {"ABJ-001"}


@pytest.mark.django_db
def test_bob_cannot_see_alice_projects(client_bob, project_alice):
    response = client_bob.get("/api/v1/projects/")
    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.django_db
def test_bob_cannot_create_project_in_alice_org(client_bob, org_alice):
    response = client_bob.post(
        "/api/v1/projects/",
        data={
            "organization": "alice-consulting",
            "name": "Intrusion",
            "project_code": "BAD-001",
        },
        format="json",
    )
    assert response.status_code == 400
    assert not Project.objects.filter(project_code="BAD-001").exists()


@pytest.mark.django_db
def test_alice_can_create_project_in_her_org(client_alice, org_alice):
    response = client_alice.post(
        "/api/v1/projects/",
        data={
            "organization": "alice-consulting",
            "name": "New Project",
            "project_code": "ABJ-002",
        },
        format="json",
    )
    assert response.status_code == 201
    assert response.json()["created_by"] == org_alice.memberships.first().user_id


@pytest.mark.django_db
def test_unauthenticated_cannot_list_projects(project_alice):
    from rest_framework.test import APIClient

    response = APIClient().get("/api/v1/projects/")
    assert response.status_code == 401

import pytest


@pytest.mark.django_db
def test_alice_sees_only_her_org(client_alice, org_alice, org_bob):
    response = client_alice.get("/api/v1/organizations/")
    assert response.status_code == 200
    slugs = {row["slug"] for row in response.json()}
    assert slugs == {"alice-consulting"}


@pytest.mark.django_db
def test_bob_sees_only_his_org(client_bob, org_alice, org_bob):
    response = client_bob.get("/api/v1/organizations/")
    assert response.status_code == 200
    slugs = {row["slug"] for row in response.json()}
    assert slugs == {"bob-logistics"}


@pytest.mark.django_db
def test_bob_cannot_retrieve_alice_org(client_bob, org_alice):
    response = client_bob.get("/api/v1/organizations/alice-consulting/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_bob_cannot_update_alice_org(client_bob, org_alice):
    response = client_bob.patch(
        "/api/v1/organizations/alice-consulting/",
        data={"name": "Hacked"},
        format="json",
    )
    assert response.status_code == 404


@pytest.mark.django_db
def test_bob_cannot_delete_alice_org(client_bob, org_alice):
    response = client_bob.delete("/api/v1/organizations/alice-consulting/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_unauthenticated_cannot_list_orgs(org_alice):
    from rest_framework.test import APIClient

    response = APIClient().get("/api/v1/organizations/")
    assert response.status_code == 401

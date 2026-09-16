import pytest
from django.contrib.auth import get_user_model
from django.test import Client

User = get_user_model()


@pytest.fixture
def user(db):
    return User.objects.create_user(username="alice", password="hunter2strong")


@pytest.fixture
def client():
    return Client()


def test_token_endpoint_returns_access_and_refresh(client, user):
    response = client.post(
        "/api/v1/auth/token/",
        data={"username": "alice", "password": "hunter2strong"},
        content_type="application/json",
    )
    assert response.status_code == 200
    payload = response.json()
    assert "access" in payload
    assert "refresh" in payload


def test_token_endpoint_rejects_invalid_credentials(client, user):
    response = client.post(
        "/api/v1/auth/token/",
        data={"username": "alice", "password": "wrong"},
        content_type="application/json",
    )
    assert response.status_code == 401


def test_me_requires_authentication(client):
    response = client.get("/api/v1/auth/me/")
    assert response.status_code == 401


def test_me_returns_authenticated_user(client, user):
    token_response = client.post(
        "/api/v1/auth/token/",
        data={"username": "alice", "password": "hunter2strong"},
        content_type="application/json",
    )
    access = token_response.json()["access"]
    response = client.get(
        "/api/v1/auth/me/",
        HTTP_AUTHORIZATION=f"Bearer {access}",
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["username"] == "alice"
    assert payload["id"] == user.id

import pytest

from apps.organizations.models import Membership, Role


@pytest.mark.django_db
def test_viewer_cannot_add_members(client_alice, org_alice, bob):
    membership = Membership.objects.get(user__username="alice", organization=org_alice)
    membership.role = Role.VIEWER
    membership.save()

    response = client_alice.post(
        f"/api/v1/organizations/{org_alice.slug}/members/",
        data={"user": bob.id, "role": Role.VIEWER},
        format="json",
    )
    assert response.status_code in (403, 404)


@pytest.mark.django_db
def test_org_admin_can_add_members(client_alice, org_alice, bob):
    response = client_alice.post(
        f"/api/v1/organizations/{org_alice.slug}/members/",
        data={"user": bob.id, "role": Role.SURVEYOR},
        format="json",
    )
    assert response.status_code == 201
    assert Membership.objects.filter(user=bob, organization=org_alice).exists()


@pytest.mark.django_db
def test_org_admin_can_change_member_role(client_alice, org_alice, bob):
    m = Membership.objects.create(user=bob, organization=org_alice, role=Role.VIEWER)
    response = client_alice.patch(
        f"/api/v1/organizations/{org_alice.slug}/members/{m.id}/",
        data={"role": Role.GIS_ANALYST},
        format="json",
    )
    assert response.status_code == 200
    m.refresh_from_db()
    assert m.role == Role.GIS_ANALYST

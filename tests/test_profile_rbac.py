from fastapi.testclient import TestClient

from app.models.user import User


def _register_and_login(client: TestClient, email: str, password: str = "CustomerPass1!") -> str:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Customer User",
            "email": email,
            "password": password,
        },
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200
    return login.json()["access_token"]


def test_profile_update_and_password_rotation(client: TestClient) -> None:
    token = _register_and_login(client, "profile@example.com", "OldPass123!")
    headers = {"Authorization": f"Bearer {token}"}

    patch_res = client.patch(
        "/api/v1/users/me",
        headers=headers,
        json={"full_name": "Updated Customer", "phone": "+91 9811122233"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["full_name"] == "Updated Customer"
    assert patch_res.json()["phone"] == "+91 9811122233"

    wrong_pw = client.post(
        "/api/v1/users/me/password",
        headers=headers,
        json={"current_password": "WrongOld1!", "new_password": "NewPass123!"},
    )
    assert wrong_pw.status_code == 400

    pw_res = client.post(
        "/api/v1/users/me/password",
        headers=headers,
        json={"current_password": "OldPass123!", "new_password": "NewPass123!"},
    )
    assert pw_res.status_code == 200

    old_login = client.post(
        "/api/v1/auth/login",
        json={"email": "profile@example.com", "password": "OldPass123!"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": "profile@example.com", "password": "NewPass123!"},
    )
    assert new_login.status_code == 200


def test_rbac_blocks_customer_and_allows_admin(
    client: TestClient,
    seeded_admin: User,
) -> None:
    customer_token = _register_and_login(client, "normal@example.com")
    customer_headers = {"Authorization": f"Bearer {customer_token}"}

    assert client.get("/api/v1/admin/users", headers=customer_headers).status_code == 403
    assert client.get("/api/v1/admin/audit-logs", headers=customer_headers).status_code == 403

    admin_login = client.post(
        "/api/v1/auth/login",
        json={"email": seeded_admin.email, "password": "AdminPass123!"},
    )
    assert admin_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    users_res = client.get("/api/v1/admin/users", headers=admin_headers)
    assert users_res.status_code == 200
    users = users_res.json()
    target = next(u for u in users if u["email"] == "normal@example.com")

    deactivate_res = client.patch(
        f"/api/v1/admin/users/{target['id']}",
        headers=admin_headers,
        json={"is_active": False},
    )
    assert deactivate_res.status_code == 200
    assert deactivate_res.json()["is_active"] is False

    # Deactivated customer can no longer log in or access /me
    blocked_login = client.post(
        "/api/v1/auth/login",
        json={"email": "normal@example.com", "password": "CustomerPass1!"},
    )
    assert blocked_login.status_code == 403

    logs_res = client.get("/api/v1/admin/audit-logs", headers=admin_headers)
    assert logs_res.status_code == 200
    assert any(log["action"] == "admin.user_updated" for log in logs_res.json())

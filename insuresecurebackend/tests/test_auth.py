from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import AuditLog, User, UserRole


def test_health_check(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_customer_registration_hashes_password_and_sets_customer_role(
    client: TestClient,
    db_session: Session,
) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "  Aarav   Sharma ",
            "email": "Aarav@Example.com",
            "phone": "+91 9876543210",
            "password": "StrongPassword1!",
            "role": "admin",  # Must not allow privilege escalation
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["full_name"] == "Aarav Sharma"
    assert data["email"] == "aarav@example.com"
    assert data["role"] == UserRole.CUSTOMER.value
    assert "password" not in data
    assert "password_hash" not in data

    user_in_db = db_session.scalar(select(User).where(User.email == "aarav@example.com"))
    assert user_in_db is not None
    assert user_in_db.password_hash.startswith("$2b$")
    assert user_in_db.password_hash != "StrongPassword1!"


def test_duplicate_email_registration_returns_conflict(client: TestClient) -> None:
    payload = {
        "full_name": "Priya Nair",
        "email": "priya@example.com",
        "password": "StrongPassword1!",
    }
    first = client.post("/api/v1/auth/register", json=payload)
    assert first.status_code == 201

    second = client.post(
        "/api/v1/auth/register",
        json={**payload, "email": "PRIYA@example.com"},
    )
    assert second.status_code == 409


def test_weak_password_is_rejected(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Weak Pass",
            "email": "weak@example.com",
            "password": "password",
        },
    )
    assert response.status_code == 422


def test_login_and_logout_revokes_token(client: TestClient, db_session: Session) -> None:
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Rohan Mehta",
            "email": "rohan@example.com",
            "password": "ValidPass123!",
        },
    )

    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "rohan@example.com", "password": "WrongPassword1!"},
    )
    assert bad_login.status_code == 401

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "rohan@example.com", "password": "ValidPass123!"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    assert "access_token" in login_res.cookies

    me_before = client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_before.status_code == 200
    assert me_before.json()["email"] == "rohan@example.com"

    logout_res = client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert logout_res.status_code == 200

    # Even with explicit Bearer token, revoked token must be rejected
    client.cookies.clear()
    me_after = client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_after.status_code == 401

    actions = [
        row.action for row in db_session.scalars(select(AuditLog).order_by(AuditLog.created_at))
    ]
    assert "user.registered" in actions
    assert "auth.login_failed" in actions
    assert "auth.login_success" in actions
    assert "auth.logout" in actions

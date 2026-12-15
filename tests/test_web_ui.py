from fastapi.testclient import TestClient

from app.models.user import User


def test_public_pages_and_health(client: TestClient) -> None:
    assert client.get("/health").json()["status"] == "ok"

    landing = client.get("/")
    assert landing.status_code == 200
    assert "Earn now. Protect later." in landing.text

    assert client.get("/register").status_code == 200
    assert client.get("/login").status_code == 200

    dash_redirect = client.get("/dashboard", follow_redirects=False)
    assert dash_redirect.status_code == 303
    assert dash_redirect.headers["location"] == "/login"


def test_authenticated_web_views_and_admin_guard(
    client: TestClient,
    seeded_admin: User,
) -> None:
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Web Customer",
            "email": "web@example.com",
            "password": "WebPassword1!",
        },
    )
    client.post(
        "/api/v1/auth/login",
        json={"email": "web@example.com", "password": "WebPassword1!"},
    )

    assert client.get("/dashboard").status_code == 200
    assert client.get("/profile").status_code == 200
    assert client.get("/admin").status_code == 403

    client.post("/api/v1/auth/logout")
    admin_login = client.post(
        "/api/v1/auth/login",
        json={"email": seeded_admin.email, "password": "AdminPass123!"},
    )
    assert admin_login.status_code == 200
    admin_page = client.get("/admin", follow_redirects=False)
    assert admin_page.status_code == 200
    assert "Users &amp; Security Audit Trail" in admin_page.text

from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.models.user import User


def test_health_endpoint(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "database": "connected"}


def test_register_success(client: TestClient):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "NewUser@Example.com",
            "password": "StrongPassword123",
            "full_name": "New User",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["email"] == "newuser@example.com"
    assert data["full_name"] == "New User"
    assert data["is_active"] is True
    assert "id" in data
    assert "created_at" in data
    assert "hashed_password" not in data


def test_register_duplicate_email_returns_409(client: TestClient):
    payload = {
        "email": "dup@example.com",
        "password": "StrongPassword123",
        "full_name": "First",
    }
    assert client.post("/api/v1/auth/register", json=payload).status_code == 201

    dup_res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "DUP@example.com",
            "password": "AnotherPassword123",
            "full_name": "Second",
        },
    )
    assert dup_res.status_code == 409


def test_register_short_password_returns_422(client: TestClient):
    res = client.post(
        "/api/v1/auth/register",
        json={"email": "short@example.com", "password": "short"},
    )
    assert res.status_code == 422


def test_login_and_me_success(client: TestClient):
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "jane@example.com",
            "password": "StrongPassword123",
            "full_name": "Jane Doe",
        },
    )

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "JANE@example.com", "password": "StrongPassword123"},
    )
    assert login_res.status_code == 200
    token_data = login_res.json()
    assert token_data["token_type"] == "bearer"
    assert token_data["access_token"]

    me_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token_data['access_token']}"},
    )
    assert me_res.status_code == 200
    me_data = me_res.json()
    assert me_data["email"] == "jane@example.com"
    assert me_data["full_name"] == "Jane Doe"


def test_login_invalid_credentials_returns_401(
    client: TestClient,
    auth_headers: dict[str, str],
):
    bad_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@example.com", "password": "WrongPassword"},
    )
    assert bad_pw.status_code == 401

    unknown = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "StrongPassword123"},
    )
    assert unknown.status_code == 401


def test_me_requires_valid_bearer_token(
    client: TestClient,
    db_session: Session,
    auth_headers: dict[str, str],
):
    assert client.get("/api/v1/auth/me").status_code == 401
    assert (
        client.get(
            "/api/v1/auth/me",
            headers={"Authorization": "Bearer not-a-jwt"},
        ).status_code
        == 401
    )

    user = db_session.scalar(select(User).where(User.email == "alice@example.com"))
    assert user is not None
    expired_token = create_access_token(
        subject=str(user.id),
        expires_delta=timedelta(minutes=-5),
    )
    assert (
        client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {expired_token}"},
        ).status_code
        == 401
    )


def test_me_rejects_inactive_user(
    client: TestClient,
    db_session: Session,
    auth_headers: dict[str, str],
):
    user = db_session.scalar(select(User).where(User.email == "alice@example.com"))
    assert user is not None
    user.is_active = False
    db_session.commit()

    res = client.get("/api/v1/auth/me", headers=auth_headers)
    assert res.status_code == 401

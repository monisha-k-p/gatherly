from datetime import datetime, timedelta, timezone
import uuid

import jwt
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import get_settings


def test_register_user_success(client: TestClient) -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": "Alice Rivera",
            "email": "alice@example.com",
            "password": "Password123",
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "alice@example.com"
    assert data["user"]["full_name"] == "Alice Rivera"
    assert data["user"]["role"] == "user"
    assert "password_hash" not in data["user"]
    assert "password" not in data["user"]


def test_register_duplicate_email_fails(client: TestClient) -> None:
    payload = {
        "full_name": "Alice Rivera",
        "email": "dup@example.com",
        "password": "Password123",
    }
    first = client.post("/api/auth/register", json=payload)
    assert first.status_code == 201

    second = client.post("/api/auth/register", json=payload)
    assert second.status_code == 409
    assert second.json()["error"]["code"] == "EMAIL_ALREADY_EXISTS"


def test_register_weak_password_fails(client: TestClient) -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": "Weak Pass",
            "email": "weak@example.com",
            "password": "short",
        },
    )
    assert response.status_code == 422


def test_register_cannot_escalate_to_admin_role(client: TestClient) -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": "Sneaky User",
            "email": "sneaky@example.com",
            "password": "Password123",
            "role": "admin",
        },
    )
    assert response.status_code == 201
    assert response.json()["user"]["role"] == "user"


def test_login_success_and_invalid_credentials(client: TestClient) -> None:
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Bob Martin",
            "email": "bob@example.com",
            "password": "Password123",
        },
    )

    ok = client.post(
        "/api/auth/login",
        json={"email": "bob@example.com", "password": "Password123"},
    )
    assert ok.status_code == 200
    assert ok.json()["user"]["email"] == "bob@example.com"
    assert "access_token" in ok.json()

    wrong_pw = client.post(
        "/api/auth/login",
        json={"email": "bob@example.com", "password": "WrongPassword1"},
    )
    assert wrong_pw.status_code == 401

    unknown = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "Password123"},
    )
    assert unknown.status_code == 401


def test_me_endpoint_requires_valid_non_expired_jwt(client: TestClient) -> None:
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Carol Danvers",
            "email": "carol@example.com",
            "password": "Password123",
        },
    )
    token = reg.json()["access_token"]
    user_id = reg.json()["user"]["id"]

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "carol@example.com"

    no_auth = client.get("/api/auth/me")
    assert no_auth.status_code == 401

    bad_auth = client.get(
        "/api/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"}
    )
    assert bad_auth.status_code == 401

    settings = get_settings()
    expired_payload = {
        "sub": user_id,
        "role": "user",
        "type": "access",
        "jti": str(uuid.uuid4()),
        "exp": datetime.now(timezone.utc) - timedelta(minutes=5),
    }
    expired_token = jwt.encode(
        expired_payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm
    )
    expired_res = client.get(
        "/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"}
    )
    assert expired_res.status_code == 401


def test_update_profile_name(client: TestClient) -> None:
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Original Name",
            "email": "profile@example.com",
            "password": "Password123",
        },
    )
    token = reg.json()["access_token"]

    res = client.patch(
        "/api/auth/me",
        json={"full_name": "Updated Name"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 200
    assert res.json()["full_name"] == "Updated Name"


def test_refresh_token_rotation_and_logout_invalidation(client: TestClient) -> None:
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Token Tester",
            "email": "tokens@example.com",
            "password": "Password123",
        },
    )
    access_token = reg.json()["access_token"]
    refresh_token = reg.json()["refresh_token"]

    refreshed = client.post("/api/auth/refresh", json={"refresh_token": refresh_token})
    assert refreshed.status_code == 200
    new_access = refreshed.json()["access_token"]
    new_refresh = refreshed.json()["refresh_token"]
    assert new_refresh != refresh_token

    reused = client.post("/api/auth/refresh", json={"refresh_token": refresh_token})
    assert reused.status_code == 401

    logout_res = client.post(
        "/api/auth/logout",
        json={"refresh_token": new_refresh},
        headers={"Authorization": f"Bearer {new_access}"},
    )
    assert logout_res.status_code == 200

    after_logout_me = client.get(
        "/api/auth/me", headers={"Authorization": f"Bearer {new_access}"}
    )
    assert after_logout_me.status_code == 401

    after_logout_refresh = client.post(
        "/api/auth/refresh", json={"refresh_token": new_refresh}
    )
    assert after_logout_refresh.status_code == 401

    # Original access token remains usable only until logged out; verify new access was revoked
    assert access_token != ""


def test_forgot_and_reset_password_flow(
    client: TestClient, db_session: Session
) -> None:
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Reset User",
            "email": "reset@example.com",
            "password": "Password123",
        },
    )

    forgot = client.post(
        "/api/auth/forgot-password", json={"email": "reset@example.com"}
    )
    assert forgot.status_code == 200

    # Verify reset works with a captured/issued token in non-production test mode
    from app.services.email_service import get_last_dispatched_tokens

    token = get_last_dispatched_tokens().get("reset_password:reset@example.com")
    assert token is not None

    reset_res = client.post(
        "/api/auth/reset-password",
        json={"token": token, "new_password": "NewPassword456"},
    )
    assert reset_res.status_code == 200

    old_login = client.post(
        "/api/auth/login",
        json={"email": "reset@example.com", "password": "Password123"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/auth/login",
        json={"email": "reset@example.com", "password": "NewPassword456"},
    )
    assert new_login.status_code == 200


def test_email_verification_flow(client: TestClient) -> None:
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Verify User",
            "email": "verify@example.com",
            "password": "Password123",
        },
    )
    token = reg.json()["access_token"]
    assert reg.json()["user"]["is_verified"] is False

    resend = client.post(
        "/api/auth/resend-verification",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resend.status_code == 200

    from app.services.email_service import get_last_dispatched_tokens

    verify_token = get_last_dispatched_tokens().get("verify_email:verify@example.com")
    assert verify_token is not None

    verified = client.post("/api/auth/verify-email", json={"token": verify_token})
    assert verified.status_code == 200
    assert verified.json()["is_verified"] is True


def test_admin_rbac_enforced(client: TestClient, db_session: Session) -> None:
    from app.models.user import User, UserRole
    from app.core.security import hash_password

    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Regular User",
            "email": "regular@example.com",
            "password": "Password123",
        },
    )
    user_token = reg.json()["access_token"]

    admin_user = User(
        full_name="Admin User",
        email="admin@example.com",
        password_hash=hash_password("AdminPass123"),
        role=UserRole.ADMIN.value,
        is_verified=True,
    )
    db_session.add(admin_user)
    db_session.commit()

    admin_login = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "AdminPass123"},
    )
    admin_token = admin_login.json()["access_token"]

    user_check = client.get(
        "/api/auth/admin-check", headers={"Authorization": f"Bearer {user_token}"}
    )
    assert user_check.status_code == 403

    admin_check = client.get(
        "/api/auth/admin-check", headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert admin_check.status_code == 200
    assert admin_check.json()["role"] == "admin"

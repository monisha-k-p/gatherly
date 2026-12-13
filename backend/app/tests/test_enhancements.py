from datetime import datetime, timedelta, timezone
from decimal import Decimal
import smtplib
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import hash_token
from app.models.event import Event
from app.models.user import AuthToken, User


def _make_event(db: Session, admin: User, code: str = "ENH-01") -> Event:
    ev = Event(
        event_code=code,
        name="Gatherly Design & Architecture Gala",
        description="A curated evening of architecture talks and live music.",
        venue="SFMOMA Atrium, San Francisco",
        category="Design",
        event_datetime=datetime.now(timezone.utc) + timedelta(days=12),
        ticket_price=Decimal("75.00"),
        total_seats=40,
        seats_available=40,
        is_featured=True,
        created_by=admin.id,
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return ev


def test_verification_dispatch_returns_masked_email_cooldown_and_enforces_429(
    client: TestClient,
) -> None:
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Elena Vance",
            "email": "elena.vance@example.com",
            "password": "Password123",
        },
    )
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    first = client.post("/api/auth/resend-verification", headers=headers)
    assert first.status_code == 200
    body = first.json()
    assert body["cooldown_seconds"] == 60
    assert body["masked_email"] == "el***@example.com"
    assert "token" not in body

    # Immediate repeat within 60-second cooldown is blocked
    second = client.post("/api/auth/resend-verification", headers=headers)
    assert second.status_code == 429
    assert second.json()["error"]["code"] == "VERIFICATION_COOLDOWN"


def test_verification_token_cannot_be_reused_or_used_when_expired(
    client: TestClient,
    db_session: Session,
) -> None:
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Token Reuse",
            "email": "reuse@example.com",
            "password": "Password123",
        },
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    user_id = reg.json()["user"]["id"]

    # Insert an expired verification token
    expired_raw = "expired-verification-token-123456"
    db_session.add(
        AuthToken(
            user_id=user_id,
            token_hash=hash_token(expired_raw),
            purpose="verify_email",
            expires_at=datetime.now(timezone.utc) - timedelta(minutes=1),
        )
    )
    db_session.commit()

    exp_res = client.post("/api/auth/verify-email", json={"token": expired_raw})
    assert exp_res.status_code == 400

    # Valid resend + verify once + reuse rejected
    resend = client.post("/api/auth/resend-verification", headers=headers)
    assert resend.status_code == 200
    from app.services.email_service import get_last_dispatched_tokens

    raw = get_last_dispatched_tokens()["verify_email:reuse@example.com"]
    ok = client.post("/api/auth/verify-email", json={"token": raw})
    assert ok.status_code == 200
    assert ok.json()["is_verified"] is True

    reused = client.post("/api/auth/verify-email", json={"token": raw})
    assert reused.status_code == 400


def test_booking_confirmation_email_smtp_failure_preserves_booking_and_idempotency(
    client: TestClient,
    db_session: Session,
    admin_user: User,
    user_headers: dict[str, str],
) -> None:
    ev = _make_event(db_session, admin_user, code="MAIL-01")

    # 1. SMTP failure must NOT fail or roll back a committed booking
    with patch(
        "app.services.email_service.ConsoleEmailService.send_booking_confirmation",
        side_effect=smtplib.SMTPException("SMTP connection timed out"),
    ):
        res = client.post(
            f"/api/events/{ev.id}/book",
            json={"tickets_count": 2},
            headers={**user_headers, "Idempotency-Key": "idem-key-001"},
        )
    assert res.status_code == 201
    booking = res.json()
    assert booking["confirmation_email_status"] == "failed"
    assert booking["tickets_count"] == 2

    # 2. Retrying same Idempotency-Key returns existing booking without duplicate booking or email
    with patch(
        "app.services.email_service.ConsoleEmailService.send_booking_confirmation"
    ) as mock_send:
        retry = client.post(
            f"/api/events/{ev.id}/book",
            json={"tickets_count": 2},
            headers={**user_headers, "Idempotency-Key": "idem-key-001"},
        )
    assert retry.status_code == 201
    assert retry.json()["id"] == booking["id"]
    mock_send.assert_not_called()

    # 3. Normal booking marks confirmation_email_status == "sent"
    ok = client.post(
        f"/api/events/{ev.id}/book",
        json={"tickets_count": 1},
        headers=user_headers,
    )
    assert ok.status_code == 201
    assert ok.json()["confirmation_email_status"] == "sent"


def test_smtp_email_service_builds_html_templates() -> None:
    from app.services.email_service import SMTPEmailService

    service = SMTPEmailService()
    html_confirm = service.render_booking_confirmation_html(
        full_name="Alex Mercer",
        event_name="Gatherly Tech Summit",
        event_datetime="2027-01-15 18:00 UTC",
        venue="Moscone Center, San Francisco",
        booking_reference="GTH-1234ABCD",
        tickets_count=2,
        unit_price="75.00",
        total_price="150.00",
        booked_at="2026-12-13 12:00 UTC",
        ticket_url="http://localhost:5173/tickets/GTH-1234ABCD",
    )
    assert "Gatherly" in html_confirm
    assert "GTH-1234ABCD" in html_confirm
    assert "Moscone Center, San Francisco" in html_confirm
    assert "$150.00" in html_confirm

    html_cancel = service.render_booking_cancellation_html(
        full_name="Alex Mercer",
        event_name="Gatherly Tech Summit",
        venue="Moscone Center, San Francisco",
        booking_reference="GTH-1234ABCD",
        tickets_count=2,
    )
    assert "Cancelled" in html_cancel
    assert "VOID" in html_cancel
    assert "GTH-1234ABCD" in html_cancel


def test_admin_bookings_users_analytics_and_image_upload(
    client: TestClient,
    db_session: Session,
    admin_user: User,
    regular_user: User,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    ev = _make_event(db_session, admin_user, code="ADM-01")
    client.post(
        f"/api/events/{ev.id}/book",
        json={"tickets_count": 3},
        headers=user_headers,
    )

    # Non-admin blocked from admin endpoints
    assert client.get("/api/admin/bookings", headers=user_headers).status_code == 403
    assert client.get("/api/admin/users", headers=user_headers).status_code == 403
    assert (
        client.get(
            f"/api/admin/users/{regular_user.id}/bookings", headers=user_headers
        ).status_code
        == 403
    )

    # Admin bookings search & filter
    bookings_res = client.get(
        "/api/admin/bookings?status=confirmed&q=Test", headers=admin_headers
    )
    assert bookings_res.status_code == 200
    b_data = bookings_res.json()
    assert b_data["total"] == 1
    assert b_data["items"][0]["customer_email"] == regular_user.email
    assert b_data["items"][0]["event_name"] == ev.name

    # Admin users search
    users_res = client.get("/api/admin/users?q=gatherly.test", headers=admin_headers)
    assert users_res.status_code == 200
    assert users_res.json()["total"] >= 2

    user_hist = client.get(
        f"/api/admin/users/{regular_user.id}/bookings", headers=admin_headers
    )
    assert user_hist.status_code == 200
    assert len(user_hist.json()) == 1

    # Extended analytics fields
    ana = client.get("/api/admin/analytics", headers=admin_headers).json()
    assert ana["total_users"] >= 2
    assert ana["total_events"] >= 1
    assert ana["upcoming_events"] >= 1
    assert len(ana["revenue_over_time"]) >= 1
    assert len(ana["bookings_over_time"]) >= 1

    # Admin image upload (1x1 valid PNG bytes)
    png_bytes = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00\x00"
        b"\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
    )
    assert (
        client.post(
            "/api/events/upload-image",
            files={"file": ("banner.png", png_bytes, "image/png")},
            headers=user_headers,
        ).status_code
        == 403
    )

    bad_type = client.post(
        "/api/events/upload-image",
        files={"file": ("evil.txt", b"hello", "text/plain")},
        headers=admin_headers,
    )
    assert bad_type.status_code == 400

    uploaded = client.post(
        "/api/events/upload-image",
        files={"file": ("banner.png", png_bytes, "image/png")},
        headers=admin_headers,
    )
    assert uploaded.status_code == 201
    assert uploaded.json()["image_url"].startswith("/uploads/")

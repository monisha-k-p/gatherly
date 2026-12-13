from datetime import datetime, timedelta, timezone
from decimal import Decimal
import uuid

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import create_access_token, hash_password
from app.models.booking import Booking, BookingStatus
from app.models.event import Event
from app.models.user import User, UserRole


def _seed_event(
    db_session: Session,
    admin_user: User,
    *,
    code: str,
    name: str,
    category: str,
    price: str = "60.00",
    total_seats: int = 20,
    days_offset: int = 10,
    is_featured: bool = False,
) -> Event:
    ev = Event(
        event_code=code,
        name=name,
        description="Curated live gathering.",
        venue="Grand Civic Hall",
        category=category,
        event_datetime=datetime.now(timezone.utc) + timedelta(days=days_offset),
        ticket_price=Decimal(price),
        total_seats=total_seats,
        seats_available=total_seats,
        is_featured=is_featured,
        created_by=admin_user.id,
    )
    db_session.add(ev)
    db_session.commit()
    db_session.refresh(ev)
    return ev


def test_qr_ticket_verification_and_cancellation_invalidation(
    client: TestClient,
    db_session: Session,
    admin_user: User,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    event = _seed_event(db_session, admin_user, code="QR-01", name="QR Gala", category="Music")
    booking = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets_count": 2},
        headers=user_headers,
    ).json()
    ref = booking["booking_reference"]
    sig = booking["qr_signature"]

    # Valid confirmed ticket
    verified = client.get(
        f"/api/bookings/verify/{ref}?sig={sig}", headers=admin_headers
    )
    assert verified.status_code == 200
    assert verified.json()["valid"] is True
    assert verified.json()["status"] == "confirmed"

    # Tampered QR signature rejected
    tampered = client.get(
        f"/api/bookings/verify/{ref}?sig=badsignature0000000000", headers=admin_headers
    )
    assert tampered.status_code == 200
    assert tampered.json()["valid"] is False
    assert tampered.json()["status"] == "invalid_signature"

    # Unknown reference -> 404
    unknown = client.get("/api/bookings/verify/GTH-NOTFOUND", headers=admin_headers)
    assert unknown.status_code == 404

    # Cancel booking -> ticket immediately becomes invalid (VOID)
    client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
    after_cancel = client.get(
        f"/api/bookings/verify/{ref}?sig={sig}", headers=admin_headers
    )
    assert after_cancel.status_code == 200
    assert after_cancel.json()["valid"] is False
    assert after_cancel.json()["status"] == "cancelled"


def test_wishlist_add_duplicate_and_remove(
    client: TestClient,
    db_session: Session,
    admin_user: User,
    user_headers: dict[str, str],
) -> None:
    event = _seed_event(db_session, admin_user, code="WISH-01", name="Wishlist Event", category="Art")

    added = client.post(f"/api/wishlist/{event.id}", headers=user_headers)
    assert added.status_code == 201

    dup = client.post(f"/api/wishlist/{event.id}", headers=user_headers)
    assert dup.status_code == 409

    listed = client.get("/api/wishlist", headers=user_headers)
    assert listed.status_code == 200
    assert len(listed.json()) == 1
    assert listed.json()[0]["event"]["id"] == str(event.id)

    removed = client.delete(f"/api/wishlist/{event.id}", headers=user_headers)
    assert removed.status_code == 200

    empty_after = client.get("/api/wishlist", headers=user_headers)
    assert empty_after.json() == []


def test_notifications_created_and_mark_read(
    client: TestClient,
    db_session: Session,
    admin_user: User,
    user_headers: dict[str, str],
) -> None:
    event = _seed_event(db_session, admin_user, code="NOTIF-01", name="Notif Event", category="Tech")
    booking = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets_count": 1},
        headers=user_headers,
    ).json()

    notifs = client.get("/api/notifications", headers=user_headers)
    assert notifs.status_code == 200
    items = notifs.json()
    assert len(items) == 1
    assert items[0]["type"] == "booking_confirmed"
    assert items[0]["is_read"] is False

    read_res = client.patch(
        f"/api/notifications/{items[0]['id']}/read", headers=user_headers
    )
    assert read_res.status_code == 200
    assert read_res.json()["is_read"] is True

    client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
    after_cancel = client.get("/api/notifications", headers=user_headers).json()
    assert len(after_cancel) == 2
    assert any(n["type"] == "booking_cancelled" for n in after_cancel)


def test_personalized_discovery_featured_trending_recommended(
    client: TestClient,
    db_session: Session,
    admin_user: User,
    user_headers: dict[str, str],
) -> None:
    music_fav = _seed_event(
        db_session,
        admin_user,
        code="DISC-M1",
        name="Indie Synth Live",
        category="Music",
        is_featured=True,
    )
    music_rec = _seed_event(
        db_session,
        admin_user,
        code="DISC-M2",
        name="Acoustic Night",
        category="Music",
        is_featured=False,
    )
    tech_ev = _seed_event(
        db_session,
        admin_user,
        code="DISC-T1",
        name="Systems Engineering Conf",
        category="Technology",
        is_featured=False,
    )

    # Save Music event to wishlist and book tickets on it -> Music becomes preferred category
    client.post(f"/api/wishlist/{music_fav.id}", headers=user_headers)
    client.post(
        f"/api/events/{music_fav.id}/book",
        json={"tickets_count": 3},
        headers=user_headers,
    )

    discover = client.get("/api/events/discover", headers=user_headers)
    assert discover.status_code == 200
    payload = discover.json()
    assert any(ev["id"] == str(music_fav.id) for ev in payload["featured"])
    assert payload["trending"][0]["id"] == str(music_fav.id)
    rec_ids = [ev["id"] for ev in payload["recommended"]]
    assert str(music_rec.id) in rec_ids
    assert str(tech_ev.id) not in rec_ids or rec_ids.index(str(music_rec.id)) < rec_ids.index(str(tech_ev.id))


def test_admin_analytics_metrics(
    client: TestClient,
    db_session: Session,
    admin_user: User,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    assert client.get("/api/admin/analytics", headers=user_headers).status_code == 403

    ev1 = _seed_event(db_session, admin_user, code="ANA-1", name="Summit A", category="Tech", price="100.00")
    ev2 = _seed_event(db_session, admin_user, code="ANA-2", name="Summit B", category="Music", price="50.00")

    b1 = client.post(f"/api/events/{ev1.id}/book", json={"tickets_count": 2}, headers=user_headers).json()
    b2 = client.post(f"/api/events/{ev2.id}/book", json={"tickets_count": 4}, headers=user_headers).json()
    client.post(f"/api/bookings/{b2['id']}/cancel", headers=user_headers)

    assert b1["status"] == "confirmed"
    analytics = client.get("/api/admin/analytics", headers=admin_headers)
    assert analytics.status_code == 200
    data = analytics.json()
    assert Decimal(str(data["total_revenue"])) == Decimal("200.00")
    assert data["tickets_sold"] == 2
    assert data["total_bookings"] == 2
    assert data["confirmed_bookings"] == 1
    assert data["cancelled_bookings"] == 1
    assert data["cancellation_rate"] == 50.0
    assert len(data["most_popular_events"]) >= 1
    assert len(data["revenue_by_event"]) >= 1


def test_reviews_eligibility_and_rating_constraints(
    client: TestClient,
    db_session: Session,
    admin_user: User,
    regular_user: User,
    user_headers: dict[str, str],
) -> None:
    past_attended_event = _seed_event(
        db_session,
        admin_user,
        code="REV-PAST",
        name="Completed Jazz Gala",
        category="Music",
        days_offset=-3,
    )
    future_event = _seed_event(
        db_session,
        admin_user,
        code="REV-FUT",
        name="Upcoming Conf",
        category="Tech",
        days_offset=5,
    )

    # User without booking cannot review past event
    no_booking = client.post(
        f"/api/events/{past_attended_event.id}/reviews",
        json={"rating": 5, "comment": "Great!"},
        headers=user_headers,
    )
    assert no_booking.status_code == 403

    # User books future event -> cannot review before completion
    client.post(
        f"/api/events/{future_event.id}/book",
        json={"tickets_count": 1},
        headers=user_headers,
    )
    before_completion = client.post(
        f"/api/events/{future_event.id}/reviews",
        json={"rating": 5, "comment": "Excited"},
        headers=user_headers,
    )
    assert before_completion.status_code == 400

    # Insert confirmed booking on completed event -> user can review once
    booking = Booking(
        booking_reference="GTH-PAST001",
        user_id=regular_user.id,
        event_id=past_attended_event.id,
        tickets_count=1,
        unit_price_at_booking=Decimal("60.00"),
        total_price=Decimal("60.00"),
        status=BookingStatus.CONFIRMED.value,
    )
    db_session.add(booking)
    db_session.commit()

    created = client.post(
        f"/api/events/{past_attended_event.id}/reviews",
        json={"rating": 5, "comment": "Unforgettable acoustics and smooth entry."},
        headers=user_headers,
    )
    assert created.status_code == 201
    assert created.json()["rating"] == 5

    dup_review = client.post(
        f"/api/events/{past_attended_event.id}/reviews",
        json={"rating": 4, "comment": "Second try"},
        headers=user_headers,
    )
    assert dup_review.status_code == 409

    reviews_list = client.get(
        f"/api/events/{past_attended_event.id}/reviews", headers=user_headers
    )
    assert reviews_list.status_code == 200
    assert len(reviews_list.json()) == 1

    ev_detail = client.get(
        f"/api/events/{past_attended_event.id}", headers=user_headers
    ).json()
    assert ev_detail["average_rating"] == 5.0
    assert ev_detail["review_count"] == 1


def test_security_headers_sql_injection_and_rate_limiting(
    client: TestClient,
    user_headers: dict[str, str],
) -> None:
    health = client.get("/api/health")
    assert health.headers.get("X-Content-Type-Options") == "nosniff"
    assert health.headers.get("X-Frame-Options") == "DENY"

    # Parameterized SQLAlchemy search safely treats SQL injection payload as literal text
    sqli = client.get(
        "/api/events/search?q=' OR 1=1 --", headers=user_headers
    )
    assert sqli.status_code == 200
    assert sqli.json()["items"] == []

    # Rate limit enforcement
    settings = get_settings()
    orig_limit = settings.auth_rate_limit_requests
    settings.auth_rate_limit_requests = 3
    try:
        for _ in range(3):
            res = client.post(
                "/api/auth/login",
                json={"email": "nobody@example.com", "password": "Password123"},
            )
            assert res.status_code == 401
        blocked = client.post(
            "/api/auth/login",
            json={"email": "nobody@example.com", "password": "Password123"},
        )
        assert blocked.status_code == 429
    finally:
        settings.auth_rate_limit_requests = orig_limit

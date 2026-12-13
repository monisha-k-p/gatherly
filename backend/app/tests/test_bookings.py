from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import uuid

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password
from app.models.event import Event
from app.models.user import User, UserRole
from app.tests.conftest import TestingSessionLocal


def _create_event(
    db_session: Session,
    admin_user: User,
    *,
    code: str = "BK-001",
    price: str = "50.00",
    total_seats: int = 10,
    days_offset: int = 7,
) -> Event:
    event = Event(
        event_code=code,
        name="Gatherly Concert Night",
        description="Live indie electronic concert.",
        venue="Fillmore Auditorium",
        category="Music",
        event_datetime=datetime.now(timezone.utc) + timedelta(days=days_offset),
        ticket_price=Decimal(price),
        total_seats=total_seats,
        seats_available=total_seats,
        is_featured=False,
        created_by=admin_user.id,
    )
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)
    return event


def test_booking_valid_and_historical_price_preserved(
    client: TestClient,
    db_session: Session,
    admin_user: User,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    event = _create_event(db_session, admin_user, code="HIST-01", price="40.00", total_seats=10)

    res = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets_count": 3},
        headers=user_headers,
    )
    assert res.status_code == 201
    booking = res.json()
    assert booking["tickets_count"] == 3
    assert booking["unit_price_at_booking"] == "40.00"
    assert booking["total_price"] == "120.00"
    assert booking["status"] == "confirmed"
    assert booking["booking_reference"].startswith("GTH-")

    # Verify seats decremented
    ev_after = client.get(f"/api/events/{event.id}", headers=user_headers).json()
    assert ev_after["seats_available"] == 7

    # Admin updates event ticket price; historical booking price must remain 40.00 / 120.00
    upd = client.put(
        f"/api/events/{event.id}",
        json={"ticket_price": "95.00"},
        headers=admin_headers,
    )
    assert upd.status_code == 200

    my_bookings = client.get("/api/bookings/me", headers=user_headers)
    assert my_bookings.status_code == 200
    items = my_bookings.json()
    assert len(items) == 1
    assert items[0]["unit_price_at_booking"] == "40.00"
    assert items[0]["total_price"] == "120.00"

    # Deleting event with confirmed bookings must fail
    del_res = client.delete(f"/api/events/{event.id}", headers=admin_headers)
    assert del_res.status_code == 409


def test_booking_validation_edge_cases(
    client: TestClient,
    db_session: Session,
    admin_user: User,
    user_headers: dict[str, str],
) -> None:
    future_event = _create_event(
        db_session, admin_user, code="EDGE-01", total_seats=2, days_offset=5
    )
    past_event = _create_event(
        db_session, admin_user, code="PAST-01", total_seats=10, days_offset=-2
    )

    assert (
        client.post(
            f"/api/events/{future_event.id}/book",
            json={"tickets_count": 0},
            headers=user_headers,
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/api/events/{future_event.id}/book",
            json={"tickets_count": -3},
            headers=user_headers,
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/api/events/{future_event.id}/book",
            json={"tickets_count": 5},
            headers=user_headers,
        ).status_code
        == 409
    )
    assert (
        client.post(
            f"/api/events/{past_event.id}/book",
            json={"tickets_count": 1},
            headers=user_headers,
        ).status_code
        == 400
    )
    assert (
        client.post(
            f"/api/events/{uuid.uuid4()}/book",
            json={"tickets_count": 1},
            headers=user_headers,
        ).status_code
        == 404
    )


def test_cancellation_ownership_double_cancel_and_started_event(
    client: TestClient,
    db_session: Session,
    admin_user: User,
    user_headers: dict[str, str],
) -> None:
    other_user = User(
        full_name="Other User",
        email="other@gatherly.test",
        password_hash=hash_password("Password123"),
        role=UserRole.USER.value,
        is_verified=True,
    )
    db_session.add(other_user)
    db_session.commit()
    other_token, _, _ = create_access_token(other_user.id, other_user.role)
    other_headers = {"Authorization": f"Bearer {other_token}"}

    event = _create_event(db_session, admin_user, code="CAN-01", total_seats=10, days_offset=5)
    booked = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets_count": 4},
        headers=user_headers,
    )
    booking_id = booked.json()["id"]

    # Another user cannot cancel
    assert (
        client.post(f"/api/bookings/{booking_id}/cancel", headers=other_headers).status_code
        == 403
    )

    # Owner cancels successfully
    cancelled = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    assert cancelled.json()["cancelled_at"] is not None

    # Seats restored
    ev_after = client.get(f"/api/events/{event.id}", headers=user_headers).json()
    assert ev_after["seats_available"] == 10

    # Double cancellation fails
    dup_cancel = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
    assert dup_cancel.status_code == 409

    # Cancelling after event start fails
    booked_again = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets_count": 2},
        headers=user_headers,
    )
    started_booking_id = booked_again.json()["id"]
    event.event_datetime = datetime.now(timezone.utc) - timedelta(hours=1)
    db_session.commit()

    after_start = client.post(
        f"/api/bookings/{started_booking_id}/cancel", headers=user_headers
    )
    assert after_start.status_code == 400


def test_concurrent_booking_prevents_overselling_with_row_locking(
    db_session: Session,
    admin_user: User,
    regular_user: User,
) -> None:
    from app.services.booking_service import BookingService

    event = _create_event(db_session, admin_user, code="CONC-01", total_seats=2, days_offset=10)
    second_user = User(
        full_name="Concurrent User",
        email="conc@gatherly.test",
        password_hash=hash_password("Password123"),
        role=UserRole.USER.value,
        is_verified=True,
    )
    db_session.add(second_user)
    db_session.commit()
    db_session.refresh(second_user)

    def attempt_book(user_id: uuid.UUID) -> str:
        session = TestingSessionLocal()
        try:
            user = session.get(User, user_id)
            assert user is not None
            BookingService(session).book_tickets(event.id, 2, user)
            return "booked"
        except Exception as exc:
            session.rollback()
            return getattr(exc, "error_code", "error")
        finally:
            session.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(attempt_book, [regular_user.id, second_user.id]))

    assert results.count("booked") == 1
    assert results.count("INSUFFICIENT_SEATS") == 1

    db_session.expire_all()
    refreshed = db_session.get(Event, event.id)
    assert refreshed is not None
    assert refreshed.seats_available == 0


def test_concurrent_add_seats_and_booking_consistency(
    db_session: Session,
    admin_user: User,
    regular_user: User,
) -> None:
    from app.schemas.event import AddSeatsRequest
    from app.services.booking_service import BookingService
    from app.services.event_service import EventService

    event = _create_event(db_session, admin_user, code="CONC-02", total_seats=5, days_offset=10)

    def book_one(_idx: int) -> str:
        session = TestingSessionLocal()
        try:
            user = session.get(User, regular_user.id)
            assert user is not None
            BookingService(session).book_tickets(event.id, 1, user)
            return "booked"
        except Exception:
            session.rollback()
            return "failed"
        finally:
            session.close()

    def add_seats_task() -> str:
        session = TestingSessionLocal()
        try:
            EventService(session).add_seats(
                event.id, AddSeatsRequest(additional_seats=5)
            )
            return "added"
        finally:
            session.close()

    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = [pool.submit(book_one, i) for i in range(5)]
        futures.append(pool.submit(add_seats_task))
        outcomes = [f.result() for f in futures]

    booked_count = outcomes.count("booked")
    assert outcomes.count("added") == 1
    assert booked_count == 5

    db_session.expire_all()
    refreshed = db_session.get(Event, event.id)
    assert refreshed is not None
    assert refreshed.total_seats == 10
    assert refreshed.seats_available == 10 - booked_count

import uuid

from sqlalchemy import desc, select
from sqlalchemy.orm import Session, joinedload

from app.models.booking import Booking, BookingStatus, Notification


class BookingRepository:
    """Data-access layer for transactional Booking operations."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id_for_update(self, booking_id: uuid.UUID) -> Booking | None:
        return self.db.scalar(
            select(Booking).where(Booking.id == booking_id).with_for_update()
        )

    def get_by_reference(self, booking_reference: str) -> Booking | None:
        return self.db.scalar(
            select(Booking)
            .options(joinedload(Booking.event), joinedload(Booking.user))
            .where(Booking.booking_reference == booking_reference.strip().upper())
        )

    def get_by_idempotency_key(
        self, user_id: uuid.UUID, idempotency_key: str
    ) -> Booking | None:
        return self.db.scalar(
            select(Booking)
            .options(joinedload(Booking.event))
            .where(
                Booking.user_id == user_id,
                Booking.idempotency_key == idempotency_key,
            )
        )

    def list_by_user(self, user_id: uuid.UUID) -> list[Booking]:
        return list(
            self.db.scalars(
                select(Booking)
                .options(joinedload(Booking.event))
                .where(Booking.user_id == user_id)
                .order_by(desc(Booking.booked_at))
            ).all()
        )

    def has_any_for_event(self, event_id: uuid.UUID) -> bool:
        return (
            self.db.scalar(
                select(Booking.id).where(Booking.event_id == event_id).limit(1)
            )
            is not None
        )

    def has_confirmed_for_event(self, event_id: uuid.UUID) -> bool:
        return (
            self.db.scalar(
                select(Booking.id)
                .where(
                    Booking.event_id == event_id,
                    Booking.status == BookingStatus.CONFIRMED.value,
                )
                .limit(1)
            )
            is not None
        )

    def create(self, booking: Booking) -> Booking:
        self.db.add(booking)
        self.db.flush()
        return booking


class NotificationRepository:
    """Data-access layer for user notifications."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, notification: Notification) -> Notification:
        self.db.add(notification)
        self.db.flush()
        return notification

    def list_by_user(self, user_id: uuid.UUID) -> list[Notification]:
        return list(
            self.db.scalars(
                select(Notification)
                .where(Notification.user_id == user_id)
                .order_by(desc(Notification.created_at))
            ).all()
        )

    def get_by_id(self, notification_id: uuid.UUID) -> Notification | None:
        return self.db.scalar(
            select(Notification).where(Notification.id == notification_id)
        )

from datetime import datetime, timezone
from decimal import Decimal
import logging
import secrets
import uuid

from fastapi import status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import GatherlyException
from app.core.security import sign_booking_reference, verify_booking_signature
from app.models.booking import Booking, BookingStatus, Notification
from app.models.user import User, UserRole
from app.repositories.booking_repository import BookingRepository, NotificationRepository
from app.repositories.event_repository import EventRepository
from app.schemas.booking import (
    BookingEventSummary,
    BookingResponse,
    TicketVerificationResponse,
)
from app.services.email_service import EmailService, get_email_service

logger = logging.getLogger("gatherly.booking")


def _generate_booking_reference() -> str:
    return f"GTH-{secrets.token_hex(4).upper()}"


def _to_booking_response(booking: Booking) -> BookingResponse:
    sig = sign_booking_reference(booking.booking_reference)
    qr_payload = f"GATHERLY|ref={booking.booking_reference}|sig={sig}"
    event_summary = (
        BookingEventSummary.model_validate(booking.event) if booking.event else None
    )
    return BookingResponse(
        id=booking.id,
        booking_reference=booking.booking_reference,
        user_id=booking.user_id,
        event_id=booking.event_id,
        tickets_count=booking.tickets_count,
        unit_price_at_booking=booking.unit_price_at_booking,
        total_price=booking.total_price,
        status=booking.status,
        confirmation_email_status=booking.confirmation_email_status,
        confirmation_email_sent_at=booking.confirmation_email_sent_at,
        booked_at=booking.booked_at,
        cancelled_at=booking.cancelled_at,
        qr_signature=sig,
        qr_payload=qr_payload,
        event=event_summary,
    )


class BookingService:
    """Transactional ticket booking, cancellation, and QR verification service."""

    def __init__(
        self,
        db: Session,
        email_service: EmailService | None = None,
    ) -> None:
        self.db = db
        self.events = EventRepository(db)
        self.bookings = BookingRepository(db)
        self.notifications = NotificationRepository(db)
        self.email_service = email_service or get_email_service()

    def book_tickets(
        self,
        event_id: uuid.UUID,
        tickets_count: int,
        user: User,
        idempotency_key: str | None = None,
    ) -> BookingResponse:
        if tickets_count < 1:
            raise GatherlyException(
                "Ticket quantity must be at least 1",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                error_code="INVALID_TICKET_COUNT",
            )

        if idempotency_key:
            existing = self.bookings.get_by_idempotency_key(user.id, idempotency_key)
            if existing is not None:
                return _to_booking_response(existing)

        # Acquire PostgreSQL row-level lock (SELECT ... FOR UPDATE) before checking availability
        event = self.events.get_by_id_for_update(event_id)
        if event is None:
            raise GatherlyException(
                "Event not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="EVENT_NOT_FOUND",
            )

        now = datetime.now(timezone.utc)
        if event.event_datetime <= now:
            raise GatherlyException(
                "Cannot book tickets for an event that has already started or ended",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="PAST_EVENT",
            )

        if event.seats_available < tickets_count:
            raise GatherlyException(
                f"Only {event.seats_available} seats remaining for this event",
                status_code=status.HTTP_409_CONFLICT,
                error_code="INSUFFICIENT_SEATS",
            )

        unit_price = event.ticket_price
        total_price = (unit_price * Decimal(tickets_count)).quantize(Decimal("0.01"))
        booking_ref = _generate_booking_reference()

        booking = Booking(
            booking_reference=booking_ref,
            user_id=user.id,
            event_id=event.id,
            tickets_count=tickets_count,
            unit_price_at_booking=unit_price,
            total_price=total_price,
            status=BookingStatus.CONFIRMED.value,
            idempotency_key=idempotency_key,
            confirmation_email_status="pending",
        )
        self.bookings.create(booking)

        event.seats_available -= tickets_count

        self.notifications.create(
            Notification(
                user_id=user.id,
                type="booking_confirmed",
                title=f"Booking Confirmed: {event.name}",
                message=(
                    f"You booked {tickets_count} ticket(s) for {event.name}. "
                    f"Reference: {booking_ref}."
                ),
                booking_id=booking.id,
            )
        )

        self.db.commit()
        self.db.refresh(booking)
        booking.event = event

        if booking.confirmation_email_status != "sent":
            settings = get_settings()
            sig = sign_booking_reference(booking_ref)
            ticket_url = (
                f"{settings.frontend_base_url.rstrip('/')}/tickets/{booking_ref}?sig={sig}"
            )
            try:
                self.email_service.send_booking_confirmation(
                    to_email=user.email,
                    full_name=user.full_name,
                    event_name=event.name,
                    booking_reference=booking_ref,
                    tickets_count=tickets_count,
                    total_price=str(total_price),
                    event_datetime=event.event_datetime.strftime("%Y-%m-%d %H:%M UTC"),
                    venue=event.venue,
                    unit_price=str(unit_price),
                    booked_at=booking.booked_at.strftime("%Y-%m-%d %H:%M UTC"),
                    ticket_url=ticket_url,
                )
                booking.confirmation_email_status = "sent"
                booking.confirmation_email_sent_at = datetime.now(timezone.utc)
                booking.confirmation_email_error = None
            except Exception as exc:
                logger.exception(
                    "Failed to send booking confirmation email for %s", booking_ref
                )
                booking.confirmation_email_status = "failed"
                booking.confirmation_email_error = str(exc)[:500]
            self.db.commit()
            self.db.refresh(booking)
            booking.event = event

        return _to_booking_response(booking)

    def list_my_bookings(self, user: User) -> list[BookingResponse]:
        bookings = self.bookings.list_by_user(user.id)
        return [_to_booking_response(b) for b in bookings]

    def cancel_booking(self, booking_id: uuid.UUID, user: User) -> BookingResponse:
        # Lock booking row first
        booking = self.bookings.get_by_id_for_update(booking_id)
        if booking is None:
            raise GatherlyException(
                "Booking not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="BOOKING_NOT_FOUND",
            )

        if booking.user_id != user.id:
            raise GatherlyException(
                "You can only cancel your own bookings",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="FORBIDDEN",
            )

        if booking.status == BookingStatus.CANCELLED.value:
            raise GatherlyException(
                "Booking has already been cancelled",
                status_code=status.HTTP_409_CONFLICT,
                error_code="ALREADY_CANCELLED",
            )

        # Lock associated event row before restoring seats
        event = self.events.get_by_id_for_update(booking.event_id)
        if event is None:
            raise GatherlyException(
                "Associated event not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="EVENT_NOT_FOUND",
            )

        now = datetime.now(timezone.utc)
        if event.event_datetime <= now:
            raise GatherlyException(
                "Cannot cancel booking after the event has started",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="EVENT_ALREADY_STARTED",
            )

        booking.status = BookingStatus.CANCELLED.value
        booking.cancelled_at = now
        event.seats_available += booking.tickets_count

        self.notifications.create(
            Notification(
                user_id=user.id,
                type="booking_cancelled",
                title=f"Booking Cancelled: {event.name}",
                message=(
                    f"Booking {booking.booking_reference} ({booking.tickets_count} ticket(s)) "
                    "has been cancelled and seats were released."
                ),
                booking_id=booking.id,
            )
        )

        self.db.commit()
        self.db.refresh(booking)
        booking.event = event

        try:
            self.email_service.send_booking_cancellation(
                to_email=user.email,
                full_name=user.full_name,
                event_name=event.name,
                booking_reference=booking.booking_reference,
                venue=event.venue,
                tickets_count=booking.tickets_count,
            )
        except Exception:
            logger.exception(
                "Failed to send booking cancellation email for %s",
                booking.booking_reference,
            )
        return _to_booking_response(booking)

    def verify_ticket(
        self,
        booking_reference: str,
        current_user: User,
        sig: str | None = None,
    ) -> TicketVerificationResponse:
        ref_clean = booking_reference.strip().upper()
        booking = self.bookings.get_by_reference(ref_clean)
        if booking is None:
            raise GatherlyException(
                f"Booking reference '{ref_clean}' was not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="BOOKING_NOT_FOUND",
            )

        if (
            current_user.role != UserRole.ADMIN.value
            and booking.user_id != current_user.id
        ):
            raise GatherlyException(
                "Not authorized to verify this ticket",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="FORBIDDEN",
            )

        if sig is not None and not verify_booking_signature(ref_clean, sig):
            return TicketVerificationResponse(
                valid=False,
                status="invalid_signature",
                message="Ticket QR signature verification failed",
                booking_reference=ref_clean,
            )

        is_confirmed = booking.status == BookingStatus.CONFIRMED.value
        return TicketVerificationResponse(
            valid=is_confirmed,
            status=booking.status,
            message=(
                "Ticket is valid for entry"
                if is_confirmed
                else "Ticket has been cancelled and is VOID"
            ),
            booking_reference=booking.booking_reference,
            tickets_count=booking.tickets_count,
            holder_name=booking.user.full_name if booking.user else None,
            event_name=booking.event.name if booking.event else None,
            venue=booking.event.venue if booking.event else None,
            event_datetime=booking.event.event_datetime if booking.event else None,
            booked_at=booking.booked_at,
            cancelled_at=booking.cancelled_at,
        )

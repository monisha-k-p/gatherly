from typing import Annotated
import uuid

from fastapi import APIRouter, Depends, Header, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.booking import (
    BookTicketsRequest,
    BookingResponse,
    TicketVerificationResponse,
)
from app.services.booking_service import BookingService

router = APIRouter(tags=["Bookings"])


@router.post(
    "/events/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Book tickets for an event inside a row-locked database transaction",
)
def book_event_tickets(
    event_id: uuid.UUID,
    payload: BookTicketsRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
) -> BookingResponse:
    return BookingService(db).book_tickets(
        event_id,
        payload.tickets_count,
        current_user,
        idempotency_key=idempotency_key,
    )


@router.get(
    "/bookings/me",
    response_model=list[BookingResponse],
    summary="List all bookings for the authenticated user",
)
def get_my_bookings(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[BookingResponse]:
    return BookingService(db).list_my_bookings(current_user)


@router.post(
    "/bookings/{booking_id}/cancel",
    response_model=BookingResponse,
    summary="Cancel an eligible booking and restore seats atomically",
)
def cancel_booking(
    booking_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> BookingResponse:
    return BookingService(db).cancel_booking(booking_id, current_user)


@router.get(
    "/bookings/verify/{booking_reference}",
    response_model=TicketVerificationResponse,
    summary="Verify a digital ticket by booking reference and optional QR signature",
)
def verify_ticket(
    booking_reference: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    sig: str | None = None,
) -> TicketVerificationResponse:
    return BookingService(db).verify_ticket(booking_reference, current_user, sig=sig)

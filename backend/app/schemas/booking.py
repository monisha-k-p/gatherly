from datetime import datetime
from decimal import Decimal
import uuid

from pydantic import BaseModel, ConfigDict, Field


class BookTicketsRequest(BaseModel):
    """Ticket booking request payload."""

    tickets_count: int = Field(ge=1, le=50)


class BookingEventSummary(BaseModel):
    """Compact event summary embedded inside booking responses."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    event_code: str
    name: str
    venue: str
    category: str
    event_datetime: datetime
    image_url: str | None


class BookingResponse(BaseModel):
    """Booking record returned to the authenticated user."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    booking_reference: str
    user_id: uuid.UUID
    event_id: uuid.UUID
    tickets_count: int
    unit_price_at_booking: Decimal
    total_price: Decimal
    status: str
    confirmation_email_status: str = "pending"
    confirmation_email_sent_at: datetime | None = None
    booked_at: datetime
    cancelled_at: datetime | None
    qr_signature: str
    qr_payload: str
    event: BookingEventSummary | None = None


class TicketVerificationResponse(BaseModel):
    """Server-verified digital ticket status returned by QR/reference verification."""

    valid: bool
    status: str
    message: str
    booking_reference: str
    tickets_count: int | None = None
    holder_name: str | None = None
    event_name: str | None = None
    venue: str | None = None
    event_datetime: datetime | None = None
    booked_at: datetime | None = None
    cancelled_at: datetime | None = None

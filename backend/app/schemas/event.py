from datetime import datetime
from decimal import Decimal
import uuid

from pydantic import BaseModel, ConfigDict, Field, field_validator


class EventCreateRequest(BaseModel):
    """Admin payload to create a new event."""

    event_code: str = Field(min_length=2, max_length=40)
    name: str = Field(min_length=2, max_length=160)
    description: str = Field(min_length=10, max_length=5000)
    venue: str = Field(min_length=2, max_length=200)
    category: str = Field(min_length=2, max_length=80)
    event_datetime: datetime
    ticket_price: Decimal = Field(ge=Decimal("0.00"), max_digits=10, decimal_places=2)
    total_seats: int = Field(ge=1, le=1_000_000)
    is_featured: bool = False
    image_url: str | None = Field(default=None, max_length=500)

    @field_validator("event_code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        return value.strip().upper()

    @field_validator("name", "description", "venue", "category")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned


class EventUpdateRequest(BaseModel):
    """Admin payload to update an existing event."""

    name: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, min_length=10, max_length=5000)
    venue: str | None = Field(default=None, min_length=2, max_length=200)
    category: str | None = Field(default=None, min_length=2, max_length=80)
    event_datetime: datetime | None = None
    ticket_price: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=10, decimal_places=2
    )
    total_seats: int | None = Field(default=None, ge=1, le=1_000_000)
    is_featured: bool | None = None
    image_url: str | None = Field(default=None, max_length=500)


class AddSeatsRequest(BaseModel):
    """Admin payload to atomically add seats to an event."""

    additional_seats: int = Field(ge=1, le=100_000)


class EventResponse(BaseModel):
    """Public/authenticated event representation."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    event_code: str
    name: str
    description: str
    venue: str
    category: str
    event_datetime: datetime
    ticket_price: Decimal
    total_seats: int
    seats_available: int
    is_featured: bool
    image_url: str | None
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime
    average_rating: float | None = None
    review_count: int = 0


class PaginatedEventsResponse(BaseModel):
    """Paginated event list payload."""

    items: list[EventResponse]
    total: int
    page: int
    page_size: int

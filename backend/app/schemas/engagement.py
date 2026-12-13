from datetime import datetime
from decimal import Decimal
import uuid

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.event import EventResponse


class WishlistItemResponse(BaseModel):
    """Saved wishlist entry with full event details."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    event_id: uuid.UUID
    created_at: datetime
    event: EventResponse


class NotificationResponse(BaseModel):
    """In-app notification entry."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    type: str
    title: str
    message: str
    booking_id: uuid.UUID | None
    is_read: bool
    created_at: datetime


class DiscoveryResponse(BaseModel):
    """Personalized discovery sections for the user dashboard."""

    featured: list[EventResponse]
    trending: list[EventResponse]
    recommended: list[EventResponse]


class EventAnalyticsItem(BaseModel):
    """Per-event revenue and ticket popularity summary."""

    event_id: uuid.UUID
    event_code: str
    name: str
    category: str
    tickets_sold: int
    total_bookings: int
    revenue: Decimal


class AdminAnalyticsResponse(BaseModel):
    """Platform-wide KPIs and event analytics for administrators."""

    total_revenue: Decimal
    tickets_sold: int
    total_bookings: int
    confirmed_bookings: int
    cancelled_bookings: int
    cancellation_rate: float
    most_popular_events: list[EventAnalyticsItem]
    revenue_by_event: list[EventAnalyticsItem]


class ReviewCreateRequest(BaseModel):
    """Attendee review submission payload."""

    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=3, max_length=2000)

    @field_validator("comment")
    @classmethod
    def strip_comment(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Comment must be at least 3 characters long")
        return cleaned


class ReviewResponse(BaseModel):
    """Public event review representation."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    event_id: uuid.UUID
    reviewer_name: str
    rating: int
    comment: str
    created_at: datetime

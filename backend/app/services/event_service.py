from datetime import datetime, timezone
from decimal import Decimal
import uuid

from fastapi import status
from sqlalchemy.orm import Session

from app.core.exceptions import GatherlyException
from app.models.event import Event
from app.models.user import User
from app.repositories.booking_repository import BookingRepository
from app.repositories.engagement_repository import ReviewRepository
from app.repositories.event_repository import EventRepository
from app.schemas.event import (
    AddSeatsRequest,
    EventCreateRequest,
    EventResponse,
    EventUpdateRequest,
    PaginatedEventsResponse,
)


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


class EventService:
    """Business rules for event management, filtering, and atomic seat updates."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.events = EventRepository(db)
        self.bookings = BookingRepository(db)
        self.reviews = ReviewRepository(db)

    def _to_response(self, event: Event) -> EventResponse:
        stats = self.reviews.get_rating_stats_map([event.id]).get(event.id, (None, 0))
        dto = EventResponse.model_validate(event)
        dto.average_rating = stats[0]
        dto.review_count = stats[1]
        return dto

    def create_event(
        self, payload: EventCreateRequest, admin_user: User
    ) -> EventResponse:
        if self.events.get_by_code(payload.event_code) is not None:
            raise GatherlyException(
                f"Event code '{payload.event_code}' already exists",
                status_code=status.HTTP_409_CONFLICT,
                error_code="EVENT_CODE_EXISTS",
            )

        event = Event(
            event_code=payload.event_code,
            name=payload.name,
            description=payload.description,
            venue=payload.venue,
            category=payload.category,
            event_datetime=_ensure_utc(payload.event_datetime),
            ticket_price=payload.ticket_price,
            total_seats=payload.total_seats,
            seats_available=payload.total_seats,
            is_featured=payload.is_featured,
            image_url=payload.image_url,
            created_by=admin_user.id,
        )
        self.events.create(event)
        self.db.commit()
        self.db.refresh(event)
        return EventResponse.model_validate(event)

    def get_event(self, event_id: uuid.UUID) -> EventResponse:
        event = self.events.get_by_id(event_id)
        if event is None:
            raise GatherlyException(
                "Event not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="EVENT_NOT_FOUND",
            )
        return self._to_response(event)

    def list_events(
        self,
        *,
        q: str | None = None,
        category: str | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        sort_by: str = "date_asc",
        page: int = 1,
        page_size: int = 20,
    ) -> PaginatedEventsResponse:
        items, total = self.events.list_filtered(
            q=q,
            category=category,
            min_price=min_price,
            max_price=max_price,
            start_date=_ensure_utc(start_date) if start_date else None,
            end_date=_ensure_utc(end_date) if end_date else None,
            sort_by=sort_by,
            page=page,
            page_size=page_size,
        )
        stats_map = self.reviews.get_rating_stats_map([item.id for item in items])
        enriched: list[EventResponse] = []
        for item in items:
            dto = EventResponse.model_validate(item)
            avg, cnt = stats_map.get(item.id, (None, 0))
            dto.average_rating = avg
            dto.review_count = cnt
            enriched.append(dto)
        return PaginatedEventsResponse(
            items=enriched,
            total=total,
            page=page,
            page_size=page_size,
        )

    def update_event(
        self, event_id: uuid.UUID, payload: EventUpdateRequest
    ) -> EventResponse:
        event = self.events.get_by_id_for_update(event_id)
        if event is None:
            raise GatherlyException(
                "Event not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="EVENT_NOT_FOUND",
            )

        updates = payload.model_dump(exclude_unset=True)
        if "total_seats" in updates and updates["total_seats"] is not None:
            new_total = int(updates["total_seats"])
            booked_seats = event.total_seats - event.seats_available
            if new_total < booked_seats:
                raise GatherlyException(
                    f"Cannot reduce total seats below {booked_seats} already booked seats",
                    status_code=status.HTTP_400_BAD_REQUEST,
                    error_code="INVALID_SEAT_CAPACITY",
                )
            event.total_seats = new_total
            event.seats_available = new_total - booked_seats
            del updates["total_seats"]

        if "event_datetime" in updates and updates["event_datetime"] is not None:
            updates["event_datetime"] = _ensure_utc(updates["event_datetime"])

        for field_name, field_value in updates.items():
            setattr(event, field_name, field_value)

        self.db.commit()
        self.db.refresh(event)
        return EventResponse.model_validate(event)

    def add_seats(
        self, event_id: uuid.UUID, payload: AddSeatsRequest
    ) -> EventResponse:
        event = self.events.get_by_id_for_update(event_id)
        if event is None:
            raise GatherlyException(
                "Event not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="EVENT_NOT_FOUND",
            )

        event.total_seats += payload.additional_seats
        event.seats_available += payload.additional_seats
        self.db.commit()
        self.db.refresh(event)
        return EventResponse.model_validate(event)

    def delete_event(self, event_id: uuid.UUID) -> None:
        event = self.events.get_by_id_for_update(event_id)
        if event is None:
            raise GatherlyException(
                "Event not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="EVENT_NOT_FOUND",
            )

        if self.bookings.has_any_for_event(event_id):
            raise GatherlyException(
                "Cannot delete an event that has existing booking records",
                status_code=status.HTTP_409_CONFLICT,
                error_code="EVENT_HAS_BOOKINGS",
            )

        self.events.delete(event)
        self.db.commit()

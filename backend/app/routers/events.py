from datetime import datetime
from decimal import Decimal
from typing import Annotated
import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_admin
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.engagement import DiscoveryResponse
from app.schemas.event import (
    AddSeatsRequest,
    EventCreateRequest,
    EventResponse,
    EventUpdateRequest,
    PaginatedEventsResponse,
)
from app.services.engagement_service import DiscoveryService
from app.services.event_service import EventService

router = APIRouter(prefix="/events", tags=["Events"])


@router.get(
    "",
    response_model=PaginatedEventsResponse,
    summary="List events with pagination, filtering, and sorting",
)
def list_events(
    _current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    category: str | None = None,
    min_price: Annotated[Decimal | None, Query(ge=0)] = None,
    max_price: Annotated[Decimal | None, Query(ge=0)] = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    sort_by: Annotated[str, Query(pattern="^(date_asc|date_desc|price_asc|price_desc)$")] = "date_asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PaginatedEventsResponse:
    return EventService(db).list_events(
        category=category,
        min_price=min_price,
        max_price=max_price,
        start_date=start_date,
        end_date=end_date,
        sort_by=sort_by,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/search",
    response_model=PaginatedEventsResponse,
    summary="Search events by name, venue, code, or description with filters",
)
def search_events(
    _current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    q: str | None = None,
    category: str | None = None,
    min_price: Annotated[Decimal | None, Query(ge=0)] = None,
    max_price: Annotated[Decimal | None, Query(ge=0)] = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    sort_by: Annotated[str, Query(pattern="^(date_asc|date_desc|price_asc|price_desc)$")] = "date_asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PaginatedEventsResponse:
    return EventService(db).list_events(
        q=q,
        category=category,
        min_price=min_price,
        max_price=max_price,
        start_date=start_date,
        end_date=end_date,
        sort_by=sort_by,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/discover",
    response_model=DiscoveryResponse,
    summary="Discover featured, trending, and personalized recommended events",
)
def discover_events(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> DiscoveryResponse:
    return DiscoveryService(db).discover_for_user(current_user)


@router.get(
    "/{event_id}",
    response_model=EventResponse,
    summary="Get event details by ID",
)
def get_event(
    event_id: uuid.UUID,
    _current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> EventResponse:
    return EventService(db).get_event(event_id)


@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new event (Admin only)",
)
def create_event(
    payload: EventCreateRequest,
    admin_user: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> EventResponse:
    return EventService(db).create_event(payload, admin_user)


@router.put(
    "/{event_id}",
    response_model=EventResponse,
    summary="Update event details (Admin only)",
)
def update_event(
    event_id: uuid.UUID,
    payload: EventUpdateRequest,
    _admin_user: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> EventResponse:
    return EventService(db).update_event(event_id, payload)


@router.delete(
    "/{event_id}",
    response_model=MessageResponse,
    summary="Delete an event with no confirmed bookings (Admin only)",
)
def delete_event(
    event_id: uuid.UUID,
    _admin_user: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> MessageResponse:
    EventService(db).delete_event(event_id)
    return MessageResponse(message="Event deleted successfully")


@router.post(
    "/{event_id}/add-seats",
    response_model=EventResponse,
    summary="Atomically add seats to an event (Admin only)",
)
def add_seats(
    event_id: uuid.UUID,
    payload: AddSeatsRequest,
    _admin_user: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> EventResponse:
    return EventService(db).add_seats(event_id, payload)

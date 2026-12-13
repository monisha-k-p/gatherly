from typing import Annotated
import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_admin
from app.models.user import User
from app.schemas.booking import BookingResponse
from app.schemas.engagement import (
    AdminAnalyticsResponse,
    PaginatedAdminBookingsResponse,
    PaginatedAdminUsersResponse,
)
from app.services.engagement_service import AdminManagementService, AnalyticsService

router = APIRouter(prefix="/admin", tags=["Admin Analytics & Management"])


@router.get(
    "/analytics",
    response_model=AdminAnalyticsResponse,
    summary="Get revenue, booking, cancellation, and popularity analytics (Admin only)",
)
def get_admin_analytics(
    _admin_user: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> AdminAnalyticsResponse:
    return AnalyticsService(db).get_admin_analytics()


@router.get(
    "/bookings",
    response_model=PaginatedAdminBookingsResponse,
    summary="List, search, filter, and sort all platform bookings (Admin only)",
)
def list_admin_bookings(
    _admin_user: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
    q: str | None = None,
    status: Annotated[str | None, Query(pattern="^(confirmed|cancelled)$")] = None,
    sort_by: Annotated[
        str, Query(pattern="^(date_desc|date_asc|amount_desc|amount_asc)$")
    ] = "date_desc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PaginatedAdminBookingsResponse:
    return AdminManagementService(db).list_bookings(
        q=q,
        status_filter=status,
        sort_by=sort_by,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/users",
    response_model=PaginatedAdminUsersResponse,
    summary="List and search registered users with booking counts (Admin only)",
)
def list_admin_users(
    _admin_user: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
    q: str | None = None,
    role: Annotated[str | None, Query(pattern="^(user|admin)$")] = None,
    is_verified: bool | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PaginatedAdminUsersResponse:
    return AdminManagementService(db).list_users(
        q=q,
        role=role,
        is_verified=is_verified,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/users/{user_id}/bookings",
    response_model=list[BookingResponse],
    summary="View booking history for a specific user (Admin only)",
)
def get_admin_user_bookings(
    user_id: uuid.UUID,
    _admin_user: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> list[BookingResponse]:
    return AdminManagementService(db).get_user_bookings(user_id)

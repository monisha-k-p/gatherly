from typing import Annotated
import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.engagement import ReviewCreateRequest, ReviewResponse
from app.services.engagement_service import ReviewService

router = APIRouter(prefix="/events", tags=["Reviews"])


@router.post(
    "/{event_id}/reviews",
    response_model=ReviewResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit a rating and review after attending a completed event",
)
def create_review(
    event_id: uuid.UUID,
    payload: ReviewCreateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> ReviewResponse:
    return ReviewService(db).create_review(event_id, payload, current_user)


@router.get(
    "/{event_id}/reviews",
    response_model=list[ReviewResponse],
    summary="List attendee reviews for an event",
)
def list_reviews(
    event_id: uuid.UUID,
    _current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[ReviewResponse]:
    return ReviewService(db).list_reviews(event_id)

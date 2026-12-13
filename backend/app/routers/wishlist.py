from typing import Annotated
import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.engagement import WishlistItemResponse
from app.services.engagement_service import WishlistService

router = APIRouter(prefix="/wishlist", tags=["Wishlist"])


@router.get(
    "",
    response_model=list[WishlistItemResponse],
    summary="List saved events in the user's wishlist",
)
def get_wishlist(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[WishlistItemResponse]:
    return WishlistService(db).list_wishlist(current_user)


@router.post(
    "/{event_id}",
    response_model=WishlistItemResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Save an event to the user's wishlist",
)
def add_to_wishlist(
    event_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> WishlistItemResponse:
    return WishlistService(db).add_to_wishlist(event_id, current_user)


@router.delete(
    "/{event_id}",
    response_model=MessageResponse,
    summary="Remove an event from the user's wishlist",
)
def remove_from_wishlist(
    event_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> MessageResponse:
    WishlistService(db).remove_from_wishlist(event_id, current_user)
    return MessageResponse(message="Removed from wishlist")

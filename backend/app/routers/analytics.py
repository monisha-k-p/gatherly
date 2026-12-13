from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_admin
from app.models.user import User
from app.schemas.engagement import AdminAnalyticsResponse
from app.services.engagement_service import AnalyticsService

router = APIRouter(prefix="/admin", tags=["Admin Analytics"])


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

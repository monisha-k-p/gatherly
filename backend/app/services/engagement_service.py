from datetime import datetime, timezone
import uuid

from fastapi import status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.exceptions import GatherlyException
from app.models.booking import Booking, BookingStatus, Notification
from app.models.engagement import Review, Wishlist
from app.models.user import User
from app.repositories.booking_repository import BookingRepository, NotificationRepository
from app.repositories.engagement_repository import (
    AnalyticsRepository,
    ReviewRepository,
    WishlistRepository,
)
from app.repositories.event_repository import EventRepository
from app.schemas.engagement import (
    AdminAnalyticsResponse,
    DiscoveryResponse,
    EventAnalyticsItem,
    NotificationResponse,
    ReviewCreateRequest,
    ReviewResponse,
    WishlistItemResponse,
)
from app.schemas.event import EventResponse


class WishlistService:
    """Manage user saved events."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.wishlists = WishlistRepository(db)
        self.events = EventRepository(db)

    def list_wishlist(self, user: User) -> list[WishlistItemResponse]:
        entries = self.wishlists.list_by_user(user.id)
        return [WishlistItemResponse.model_validate(entry) for entry in entries]

    def add_to_wishlist(self, event_id: uuid.UUID, user: User) -> WishlistItemResponse:
        event = self.events.get_by_id(event_id)
        if event is None:
            raise GatherlyException(
                "Event not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="EVENT_NOT_FOUND",
            )
        if self.wishlists.get_entry(user.id, event_id) is not None:
            raise GatherlyException(
                "Event is already in your wishlist",
                status_code=status.HTTP_409_CONFLICT,
                error_code="WISHLIST_DUPLICATE",
            )

        entry = Wishlist(user_id=user.id, event_id=event_id)
        self.wishlists.create(entry)
        self.db.commit()
        self.db.refresh(entry)
        entry.event = event
        return WishlistItemResponse.model_validate(entry)

    def remove_from_wishlist(self, event_id: uuid.UUID, user: User) -> None:
        entry = self.wishlists.get_entry(user.id, event_id)
        if entry is None:
            raise GatherlyException(
                "Event is not in your wishlist",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="WISHLIST_NOT_FOUND",
            )
        self.wishlists.delete(entry)
        self.db.commit()


class NotificationService:
    """In-app notification retrieval and read-state management."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.notifications = NotificationRepository(db)

    def list_for_user(self, user: User) -> list[NotificationResponse]:
        items = self.notifications.list_by_user(user.id)
        return [NotificationResponse.model_validate(item) for item in items]

    def mark_as_read(
        self, notification_id: uuid.UUID, user: User
    ) -> NotificationResponse:
        notif = self.notifications.get_by_id(notification_id)
        if notif is None:
            raise GatherlyException(
                "Notification not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="NOTIFICATION_NOT_FOUND",
            )
        if notif.user_id != user.id:
            raise GatherlyException(
                "Not authorized to modify this notification",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="FORBIDDEN",
            )
        notif.is_read = True
        self.db.commit()
        self.db.refresh(notif)
        return NotificationResponse.model_validate(notif)

    def mark_all_as_read(self, user: User) -> None:
        self.db.execute(
            update(Notification)
            .where(Notification.user_id == user.id, Notification.is_read.is_(False))
            .values(is_read=True)
        )
        self.db.commit()


class DiscoveryService:
    """Personalized discovery sections (featured, trending, recommended)."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.analytics = AnalyticsRepository(db)
        self.bookings = BookingRepository(db)
        self.reviews = ReviewRepository(db)

    def _enrich(self, events: list) -> list[EventResponse]:
        stats_map = self.reviews.get_rating_stats_map([e.id for e in events])
        result: list[EventResponse] = []
        for ev in events:
            dto = EventResponse.model_validate(ev)
            avg, cnt = stats_map.get(ev.id, (None, 0))
            dto.average_rating = avg
            dto.review_count = cnt
            result.append(dto)
        return result

    def discover_for_user(self, user: User) -> DiscoveryResponse:
        featured = self.analytics.get_upcoming_featured()
        trending = self.analytics.get_trending_upcoming()
        preferred = self.analytics.get_user_preferred_categories(user.id)
        booked_ids = {b.event_id for b in self.bookings.list_by_user(user.id)}
        recommended = self.analytics.get_recommended_events(preferred, booked_ids)
        return DiscoveryResponse(
            featured=self._enrich(featured),
            trending=self._enrich(trending),
            recommended=self._enrich(recommended),
        )


class AnalyticsService:
    """Admin revenue and booking analytics computations."""

    def __init__(self, db: Session) -> None:
        self.analytics = AnalyticsRepository(db)

    def get_admin_analytics(self) -> AdminAnalyticsResponse:
        (
            total_revenue,
            tickets_sold,
            total_bookings,
            confirmed_bookings,
            cancelled_bookings,
        ) = self.analytics.get_booking_totals()

        cancellation_rate = (
            round((cancelled_bookings / total_bookings) * 100.0, 2)
            if total_bookings > 0
            else 0.0
        )

        per_event = self.analytics.get_per_event_analytics()
        items = [
            EventAnalyticsItem(
                event_id=ev.id,
                event_code=ev.event_code,
                name=ev.name,
                category=ev.category,
                tickets_sold=sold,
                total_bookings=b_count,
                revenue=rev,
            )
            for ev, sold, b_count, rev in per_event
        ]

        most_popular = sorted(items, key=lambda x: x.tickets_sold, reverse=True)[:5]
        by_revenue = sorted(items, key=lambda x: x.revenue, reverse=True)[:10]

        return AdminAnalyticsResponse(
            total_revenue=total_revenue,
            tickets_sold=tickets_sold,
            total_bookings=total_bookings,
            confirmed_bookings=confirmed_bookings,
            cancelled_bookings=cancelled_bookings,
            cancellation_rate=cancellation_rate,
            most_popular_events=most_popular,
            revenue_by_event=by_revenue,
        )


class ReviewService:
    """Post-event attendee review submission and retrieval."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.events = EventRepository(db)
        self.reviews = ReviewRepository(db)

    def _has_confirmed_booking(self, user_id: uuid.UUID, event_id: uuid.UUID) -> bool:
        return (
            self.db.scalar(
                select(Booking.id)
                .where(
                    Booking.user_id == user_id,
                    Booking.event_id == event_id,
                    Booking.status == BookingStatus.CONFIRMED.value,
                )
                .limit(1)
            )
            is not None
        )

    def create_review(
        self, event_id: uuid.UUID, payload: ReviewCreateRequest, user: User
    ) -> ReviewResponse:
        event = self.events.get_by_id(event_id)
        if event is None:
            raise GatherlyException(
                "Event not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="EVENT_NOT_FOUND",
            )

        if not self._has_confirmed_booking(user.id, event_id):
            raise GatherlyException(
                "Only attendees with a confirmed booking can review this event",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="REVIEW_NOT_ELIGIBLE",
            )

        now = datetime.now(timezone.utc)
        if event.event_datetime > now:
            raise GatherlyException(
                "Reviews can only be submitted after the event has occurred",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="EVENT_NOT_COMPLETED",
            )

        if self.reviews.get_by_user_and_event(user.id, event_id) is not None:
            raise GatherlyException(
                "You have already reviewed this event",
                status_code=status.HTTP_409_CONFLICT,
                error_code="REVIEW_ALREADY_EXISTS",
            )

        review = Review(
            user_id=user.id,
            event_id=event_id,
            rating=payload.rating,
            comment=payload.comment,
        )
        self.reviews.create(review)
        self.db.commit()
        self.db.refresh(review)
        return ReviewResponse(
            id=review.id,
            user_id=review.user_id,
            event_id=review.event_id,
            reviewer_name=user.full_name,
            rating=review.rating,
            comment=review.comment,
            created_at=review.created_at,
        )

    def list_reviews(self, event_id: uuid.UUID) -> list[ReviewResponse]:
        if self.events.get_by_id(event_id) is None:
            raise GatherlyException(
                "Event not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="EVENT_NOT_FOUND",
            )
        reviews = self.reviews.list_by_event(event_id)
        return [
            ReviewResponse(
                id=r.id,
                user_id=r.user_id,
                event_id=r.event_id,
                reviewer_name=r.user.full_name if r.user else "Attendee",
                rating=r.rating,
                comment=r.comment,
                created_at=r.created_at,
            )
            for r in reviews
        ]

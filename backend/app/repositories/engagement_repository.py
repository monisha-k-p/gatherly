from datetime import datetime, timezone
from decimal import Decimal
import uuid

from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models.booking import Booking, BookingStatus
from app.models.engagement import Review, Wishlist
from app.models.event import Event
from app.models.user import User


class WishlistRepository:
    """Data-access layer for user wishlist bookmarks."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_entry(self, user_id: uuid.UUID, event_id: uuid.UUID) -> Wishlist | None:
        return self.db.scalar(
            select(Wishlist).where(
                Wishlist.user_id == user_id, Wishlist.event_id == event_id
            )
        )

    def list_by_user(self, user_id: uuid.UUID) -> list[Wishlist]:
        return list(
            self.db.scalars(
                select(Wishlist)
                .options(joinedload(Wishlist.event))
                .where(Wishlist.user_id == user_id)
                .order_by(desc(Wishlist.created_at))
            ).all()
        )

    def create(self, entry: Wishlist) -> Wishlist:
        self.db.add(entry)
        self.db.flush()
        return entry

    def delete(self, entry: Wishlist) -> None:
        self.db.delete(entry)
        self.db.flush()


class ReviewRepository:
    """Data-access layer for verified event reviews."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_user_and_event(
        self, user_id: uuid.UUID, event_id: uuid.UUID
    ) -> Review | None:
        return self.db.scalar(
            select(Review).where(
                Review.user_id == user_id, Review.event_id == event_id
            )
        )

    def list_by_event(self, event_id: uuid.UUID) -> list[Review]:
        return list(
            self.db.scalars(
                select(Review)
                .options(joinedload(Review.user))
                .where(Review.event_id == event_id)
                .order_by(desc(Review.created_at))
            ).all()
        )

    def get_rating_stats_map(
        self, event_ids: list[uuid.UUID]
    ) -> dict[uuid.UUID, tuple[float | None, int]]:
        if not event_ids:
            return {}
        rows = self.db.execute(
            select(
                Review.event_id,
                func.avg(Review.rating),
                func.count(Review.id),
            )
            .where(Review.event_id.in_(event_ids))
            .group_by(Review.event_id)
        ).all()
        return {
            row[0]: (round(float(row[1]), 2) if row[1] is not None else None, int(row[2]))
            for row in rows
        }

    def create(self, review: Review) -> Review:
        self.db.add(review)
        self.db.flush()
        return review


class AnalyticsRepository:
    """Aggregate queries for personalized discovery and admin analytics."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_upcoming_featured(self, limit: int = 6) -> list[Event]:
        now = datetime.now(timezone.utc)
        return list(
            self.db.scalars(
                select(Event)
                .where(Event.is_featured.is_(True), Event.event_datetime > now)
                .order_by(Event.event_datetime.asc())
                .limit(limit)
            ).all()
        )

    def get_trending_upcoming(self, limit: int = 6) -> list[Event]:
        now = datetime.now(timezone.utc)
        confirmed_tickets = func.coalesce(
            func.sum(
                Booking.tickets_count
            ).filter(Booking.status == BookingStatus.CONFIRMED.value),
            0,
        )
        rows = self.db.execute(
            select(Event)
            .outerjoin(Booking, Booking.event_id == Event.id)
            .where(Event.event_datetime > now)
            .group_by(Event.id)
            .order_by(desc(confirmed_tickets), Event.event_datetime.asc())
            .limit(limit)
        ).scalars().all()
        return list(rows)

    def get_user_preferred_categories(self, user_id: uuid.UUID) -> list[str]:
        booked_cats = self.db.scalars(
            select(Event.category)
            .join(Booking, Booking.event_id == Event.id)
            .where(Booking.user_id == user_id)
        ).all()
        wished_cats = self.db.scalars(
            select(Event.category)
            .join(Wishlist, Wishlist.event_id == Event.id)
            .where(Wishlist.user_id == user_id)
        ).all()
        counts: dict[str, int] = {}
        for cat in [*booked_cats, *wished_cats]:
            counts[cat] = counts.get(cat, 0) + 1
        return [cat for cat, _ in sorted(counts.items(), key=lambda x: x[1], reverse=True)]

    def get_recommended_events(
        self, preferred_categories: list[str], exclude_event_ids: set[uuid.UUID], limit: int = 6
    ) -> list[Event]:
        now = datetime.now(timezone.utc)
        if not preferred_categories:
            return self.get_trending_upcoming(limit=limit)

        stmt = (
            select(Event)
            .where(
                Event.event_datetime > now,
                Event.category.in_(preferred_categories),
                Event.seats_available > 0,
            )
            .order_by(Event.event_datetime.asc())
            .limit(limit * 2)
        )
        candidates = list(self.db.scalars(stmt).all())
        prioritized = [ev for ev in candidates if ev.id not in exclude_event_ids]
        if len(prioritized) < limit:
            seen_ids = {ev.id for ev in prioritized}
            for ev in candidates:
                if ev.id not in seen_ids:
                    prioritized.append(ev)
                    seen_ids.add(ev.id)
        return prioritized[:limit]

    def get_booking_totals(self) -> tuple[Decimal, int, int, int, int]:
        total_bookings = self.db.scalar(select(func.count(Booking.id))) or 0
        confirmed_bookings = (
            self.db.scalar(
                select(func.count(Booking.id)).where(
                    Booking.status == BookingStatus.CONFIRMED.value
                )
            )
            or 0
        )
        cancelled_bookings = (
            self.db.scalar(
                select(func.count(Booking.id)).where(
                    Booking.status == BookingStatus.CANCELLED.value
                )
            )
            or 0
        )
        revenue_raw = self.db.scalar(
            select(func.coalesce(func.sum(Booking.total_price), 0)).where(
                Booking.status == BookingStatus.CONFIRMED.value
            )
        )
        tickets_sold = (
            self.db.scalar(
                select(func.coalesce(func.sum(Booking.tickets_count), 0)).where(
                    Booking.status == BookingStatus.CONFIRMED.value
                )
            )
            or 0
        )
        return (
            Decimal(str(revenue_raw or 0)).quantize(Decimal("0.01")),
            int(tickets_sold),
            int(total_bookings),
            int(confirmed_bookings),
            int(cancelled_bookings),
        )

    def get_per_event_analytics(self) -> list[tuple[Event, int, int, Decimal]]:
        tickets_expr = func.coalesce(
            func.sum(Booking.tickets_count).filter(
                Booking.status == BookingStatus.CONFIRMED.value
            ),
            0,
        )
        bookings_expr = func.count(Booking.id).filter(
            Booking.status == BookingStatus.CONFIRMED.value
        )
        revenue_expr = func.coalesce(
            func.sum(Booking.total_price).filter(
                Booking.status == BookingStatus.CONFIRMED.value
            ),
            0,
        )
        rows = self.db.execute(
            select(Event, tickets_expr, bookings_expr, revenue_expr)
            .outerjoin(Booking, Booking.event_id == Event.id)
            .group_by(Event.id)
        ).all()
        return [
            (
                row[0],
                int(row[1] or 0),
                int(row[2] or 0),
                Decimal(str(row[3] or 0)).quantize(Decimal("0.01")),
            )
            for row in rows
        ]

    def get_platform_counts(self) -> tuple[int, int, int]:
        now = datetime.now(timezone.utc)
        total_users = self.db.scalar(select(func.count(User.id))) or 0
        total_events = self.db.scalar(select(func.count(Event.id))) or 0
        upcoming_events = (
            self.db.scalar(
                select(func.count(Event.id)).where(Event.event_datetime > now)
            )
            or 0
        )
        return int(total_users), int(total_events), int(upcoming_events)

    def get_daily_booking_series(self) -> list[tuple[str, Decimal, int, int, int]]:
        day_expr = func.to_char(
            func.date_trunc("day", Booking.booked_at), "YYYY-MM-DD"
        )
        revenue_expr = func.coalesce(
            func.sum(Booking.total_price).filter(
                Booking.status == BookingStatus.CONFIRMED.value
            ),
            0,
        )
        total_expr = func.count(Booking.id)
        confirmed_expr = func.count(Booking.id).filter(
            Booking.status == BookingStatus.CONFIRMED.value
        )
        cancelled_expr = func.count(Booking.id).filter(
            Booking.status == BookingStatus.CANCELLED.value
        )
        rows = self.db.execute(
            select(day_expr, revenue_expr, total_expr, confirmed_expr, cancelled_expr)
            .group_by(day_expr)
            .order_by(asc(day_expr))
        ).all()
        return [
            (
                str(r[0]),
                Decimal(str(r[1] or 0)).quantize(Decimal("0.01")),
                int(r[2] or 0),
                int(r[3] or 0),
                int(r[4] or 0),
            )
            for r in rows
        ]

    def list_admin_bookings(
        self,
        *,
        q: str | None = None,
        status_filter: str | None = None,
        sort_by: str = "date_desc",
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[Booking], int]:
        stmt = (
            select(Booking)
            .join(User, User.id == Booking.user_id)
            .join(Event, Event.id == Booking.event_id)
            .options(joinedload(Booking.user), joinedload(Booking.event))
        )
        if q:
            pattern = f"%{q.strip()}%"
            stmt = stmt.where(
                or_(
                    Booking.booking_reference.ilike(pattern),
                    User.full_name.ilike(pattern),
                    User.email.ilike(pattern),
                    Event.name.ilike(pattern),
                    Event.event_code.ilike(pattern),
                )
            )
        if status_filter in (BookingStatus.CONFIRMED.value, BookingStatus.CANCELLED.value):
            stmt = stmt.where(Booking.status == status_filter)

        total = self.db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
        sort_map = {
            "date_desc": desc(Booking.booked_at),
            "date_asc": asc(Booking.booked_at),
            "amount_desc": desc(Booking.total_price),
            "amount_asc": asc(Booking.total_price),
        }
        order_clause = sort_map.get(sort_by, desc(Booking.booked_at))
        items = list(
            self.db.scalars(
                stmt.order_by(order_clause)
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        return items, int(total)

    def list_admin_users(
        self,
        *,
        q: str | None = None,
        role: str | None = None,
        is_verified: bool | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[tuple[User, int, Decimal]], int]:
        bookings_count_expr = func.count(Booking.id)
        spent_expr = func.coalesce(
            func.sum(Booking.total_price).filter(
                Booking.status == BookingStatus.CONFIRMED.value
            ),
            0,
        )
        base_stmt = select(User)
        if q:
            pattern = f"%{q.strip()}%"
            base_stmt = base_stmt.where(
                or_(User.full_name.ilike(pattern), User.email.ilike(pattern))
            )
        if role in ("user", "admin"):
            base_stmt = base_stmt.where(User.role == role)
        if is_verified is not None:
            base_stmt = base_stmt.where(User.is_verified.is_(is_verified))

        total = self.db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0

        stmt = (
            select(User, bookings_count_expr, spent_expr)
            .outerjoin(Booking, Booking.user_id == User.id)
        )
        if q:
            pattern = f"%{q.strip()}%"
            stmt = stmt.where(
                or_(User.full_name.ilike(pattern), User.email.ilike(pattern))
            )
        if role in ("user", "admin"):
            stmt = stmt.where(User.role == role)
        if is_verified is not None:
            stmt = stmt.where(User.is_verified.is_(is_verified))

        rows = self.db.execute(
            stmt.group_by(User.id)
            .order_by(desc(User.created_at))
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
        return (
            [
                (
                    row[0],
                    int(row[1] or 0),
                    Decimal(str(row[2] or 0)).quantize(Decimal("0.01")),
                )
                for row in rows
            ],
            int(total),
        )

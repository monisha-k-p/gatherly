from datetime import datetime
from decimal import Decimal
import uuid

from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session

from app.models.event import Event


class EventRepository:
    """Data-access layer for Event queries, filtering, and row-level locking."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, event_id: uuid.UUID) -> Event | None:
        return self.db.scalar(select(Event).where(Event.id == event_id))

    def get_by_id_for_update(self, event_id: uuid.UUID) -> Event | None:
        return self.db.scalar(
            select(Event).where(Event.id == event_id).with_for_update()
        )

    def get_by_code(self, event_code: str) -> Event | None:
        return self.db.scalar(
            select(Event).where(Event.event_code == event_code.upper())
        )

    def create(self, event: Event) -> Event:
        self.db.add(event)
        self.db.flush()
        return event

    def delete(self, event: Event) -> None:
        self.db.delete(event)
        self.db.flush()

    def list_filtered(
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
    ) -> tuple[list[Event], int]:
        stmt = select(Event)

        if q:
            pattern = f"%{q.strip()}%"
            stmt = stmt.where(
                or_(
                    Event.name.ilike(pattern),
                    Event.venue.ilike(pattern),
                    Event.description.ilike(pattern),
                    Event.event_code.ilike(pattern),
                )
            )

        if category:
            stmt = stmt.where(func.lower(Event.category) == category.strip().lower())

        if min_price is not None:
            stmt = stmt.where(Event.ticket_price >= min_price)

        if max_price is not None:
            stmt = stmt.where(Event.ticket_price <= max_price)

        if start_date is not None:
            stmt = stmt.where(Event.event_datetime >= start_date)

        if end_date is not None:
            stmt = stmt.where(Event.event_datetime <= end_date)

        total = self.db.scalar(select(func.count()).select_from(stmt.subquery())) or 0

        sort_map = {
            "date_asc": asc(Event.event_datetime),
            "date_desc": desc(Event.event_datetime),
            "price_asc": asc(Event.ticket_price),
            "price_desc": desc(Event.ticket_price),
        }
        order_clause = sort_map.get(sort_by, asc(Event.event_datetime))
        stmt = (
            stmt.order_by(order_clause, asc(Event.id))
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        items = list(self.db.scalars(stmt).all())
        return items, int(total)

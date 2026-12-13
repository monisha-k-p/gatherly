"""Idempotent local development seed script for Gatherly.

Run with:
    python -m app.seed
"""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
import os

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.event import Event
from app.models.user import User, UserRole
from app.repositories.event_repository import EventRepository
from app.repositories.user_repository import UserRepository


def seed() -> None:
    admin_email = os.getenv("SEED_ADMIN_EMAIL", "admin@gatherly.local")
    admin_password = os.getenv("SEED_ADMIN_PASSWORD", "AdminPass123!")
    user_email = os.getenv("SEED_USER_EMAIL", "alex@gatherly.local")
    user_password = os.getenv("SEED_USER_PASSWORD", "UserPass123!")

    db = SessionLocal()
    try:
        users = UserRepository(db)
        events = EventRepository(db)

        admin = users.get_by_email(admin_email)
        if admin is None:
            admin = User(
                full_name="Gatherly Curator",
                email=admin_email,
                password_hash=hash_password(admin_password),
                role=UserRole.ADMIN.value,
                is_verified=True,
            )
            users.create(admin)

        demo_user = users.get_by_email(user_email)
        if demo_user is None:
            demo_user = User(
                full_name="Alex Mercer",
                email=user_email,
                password_hash=hash_password(user_password),
                role=UserRole.USER.value,
                is_verified=True,
            )
            users.create(demo_user)

        db.flush()

        now = datetime.now(timezone.utc)
        catalog = [
            {
                "event_code": "GTH-TECH-2027",
                "name": "Systems & AI Architecture Summit",
                "description": (
                    "Two days of deep architectural keynotes, distributed database labs, "
                    "and live production engineering panels."
                ),
                "venue": "SFJAZZ & Civic Center, San Francisco",
                "category": "Technology",
                "days": 14,
                "price": "149.00",
                "seats": 240,
                "featured": True,
                "image": "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80",
            },
            {
                "event_code": "GTH-MUS-2027",
                "name": "Solstice Analog & Synth Session",
                "description": (
                    "An intimate late-evening spatial audio concert featuring modular "
                    "synthesizers and ambient string arrangements."
                ),
                "venue": "Brooklyn Steel, New York",
                "category": "Music",
                "days": 9,
                "price": "65.00",
                "seats": 180,
                "featured": True,
                "image": "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=80",
            },
            {
                "event_code": "GTH-DES-2027",
                "name": "Craft & Interface Design Forum",
                "description": (
                    "Product designers, typographers, and design engineers exploring "
                    "tactile web interfaces and accessible design systems."
                ),
                "venue": "Barbican Centre, London",
                "category": "Design",
                "days": 21,
                "price": "89.00",
                "seats": 150,
                "featured": True,
                "image": "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80",
            },
            {
                "event_code": "GTH-ART-2027",
                "name": "Nocturne Light & Sculpture Exhibition",
                "description": (
                    "After-hours gallery walkthrough with generative projection installations "
                    "and curator-led conversations."
                ),
                "venue": "Mori Art Pavilion, Tokyo",
                "category": "Art",
                "days": 28,
                "price": "38.00",
                "seats": 95,
                "featured": False,
                "image": "https://images.unsplash.com/photo-1518998053901-5348d3961a04?auto=format&fit=crop&w=1200&q=80",
            },
            {
                "event_code": "GTH-FOOD-2027",
                "name": "Artisan Roasters & Culinary Tasting",
                "description": (
                    "Single-origin coffee cuppings paired with seasonal small plates "
                    "from independent culinary studios."
                ),
                "venue": "Ferry Building Marketplace, San Francisco",
                "category": "Food & Drink",
                "days": 6,
                "price": "52.00",
                "seats": 60,
                "featured": False,
                "image": "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80",
            },
            {
                "event_code": "GTH-WELL-2027",
                "name": "Sunrise Sound Bath & Breathwork",
                "description": (
                    "Guided morning acoustic mindfulness session in a sunlit conservatory."
                ),
                "venue": "Kew Glasshouse, London",
                "category": "Wellness",
                "days": 12,
                "price": "32.00",
                "seats": 45,
                "featured": False,
                "image": "https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=1200&q=80",
            },
        ]

        for item in catalog:
            if events.get_by_code(item["event_code"]) is None:
                events.create(
                    Event(
                        event_code=item["event_code"],
                        name=item["name"],
                        description=item["description"],
                        venue=item["venue"],
                        category=item["category"],
                        event_datetime=now + timedelta(days=item["days"]),
                        ticket_price=Decimal(item["price"]),
                        total_seats=item["seats"],
                        seats_available=item["seats"],
                        is_featured=item["featured"],
                        image_url=item["image"],
                        created_by=admin.id,
                    )
                )

        db.commit()
        print("Gatherly database seeded successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    seed()

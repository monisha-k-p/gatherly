# Gatherly System Architecture

## Three-Tier Modular Architecture

1. **Presentation Layer (`frontend/`)**: React 18, TypeScript (strict), Tailwind CSS, React Router v6, Axios with automatic JWT refresh-token rotation, React Hook Form + Zod validation, Recharts analytics, and `qrcode.react` digital passes.
2. **Application & API Layer (`backend/app/`)**: Thin FastAPI routers delegate to SOLID single-responsibility services (`AuthService`, `EventService`, `BookingService`, `WishlistService`, `NotificationService`, `DiscoveryService`, `AnalyticsService`, `ReviewService`), which coordinate repositories (`UserRepository`, `TokenRepository`, `EventRepository`, `BookingRepository`, `NotificationRepository`, `WishlistRepository`, `ReviewRepository`, `AnalyticsRepository`) and external adapters (`EmailService`).
3. **Persistence Layer (PostgreSQL 16 + Alembic)**: UUID primary keys, UTC `TIMESTAMPTZ` columns, unique constraints, foreign keys, check constraints (`ticket_price >= 0`, `seats_available >= 0 AND seats_available <= total_seats`, `tickets_count >= 1`, `rating BETWEEN 1 AND 5`), and row-level pessimistic locking (`SELECT ... FOR UPDATE`).

## Transactional Booking & Cancellation Sequence

- **Booking (`POST /api/events/{id}/book`)**:
  1. Authenticate user JWT & check JTI revocation.
  2. Acquire `SELECT ... FOR UPDATE` row lock on the target `events` row.
  3. Verify event exists, `event_datetime > now()`, and `seats_available >= tickets_count`.
  4. Snapshot `unit_price_at_booking = event.ticket_price` and compute `total_price`.
  5. Insert `Booking`, decrement `event.seats_available`, insert `Notification`, and commit atomically.
- **Cancellation (`POST /api/bookings/{id}/cancel`)**:
  1. Acquire `SELECT ... FOR UPDATE` on `bookings` row, verify ownership and `status == 'confirmed'`.
  2. Acquire `SELECT ... FOR UPDATE` on `events` row, verify `event_datetime > now()`.
  3. Set `status = 'cancelled'`, `cancelled_at = now()`, restore `seats_available`, create cancellation `Notification`, and commit atomically.

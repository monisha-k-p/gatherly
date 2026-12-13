# Gatherly — Event Discovery & Ticket Booking Platform

Gatherly is a full-stack event discovery and transactional ticket booking platform built with **FastAPI**, **SQLAlchemy 2.x**, **Alembic**, **PostgreSQL 16**, **React**, **TypeScript**, and **Tailwind CSS**.

---

## Key Capabilities

### Tier 1 — Core Platform
- **Authentication & RBAC**: Argon2 password hashing, strong password policy, JWT access + rotating refresh tokens, logout token revocation (`jti`), password reset & email verification architecture, and `user` / `admin` role enforcement.
- **Event Management**: Create, update, delete (blocked when bookings exist), unique `event_code`, UTC `TIMESTAMPTZ` dates, and atomic seat additions (`SELECT ... FOR UPDATE`).
- **Search, Filtering & Sorting**: Case-insensitive search by event name/venue/code, category & price range filters, and sorting by upcoming date or ticket price.
- **Transactional Booking & Cancellation**: PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) prevents concurrent overselling, preserves immutable `unit_price_at_booking`, validates event timing, restores seats atomically on cancellation, and blocks duplicate or unauthorized cancellations.

### Tier 2 & 3 — Differentiators & Enhancements
- **Interactive Email Verification**: Masked email display (`el***@example.com`), 60-second resend cooldown (`429 VERIFICATION_COOLDOWN`), single-use SHA-256 hashed verification tokens, rate limiting, and immediate UI badge updates.
- **Transactional Confirmation & Cancellation Emails**: Multipart responsive HTML + plaintext templates via `EmailService` (`ConsoleEmailService` / `SMTPEmailService`), `Idempotency-Key` duplicate prevention, and resilient delivery tracking (`confirmation_email_status`) so SMTP failures never lose committed bookings.
- **Digital Tickets & QR Verification**: Unique `GTH-XXXXXXXX` booking references with HMAC-SHA256 signed QR payloads, `VOID` watermark on cancelled tickets, and server-side verification (`GET /api/bookings/verify/{booking_reference}`).
- **Personalized Discovery**: Featured collections, booking-ranked trending events, and category-based recommendations from bookings & wishlists.
- **Wishlist & Notifications**: Save/remove events, in-app booking & cancellation notifications with read/unread tracking.
- **Complete Admin Console & Analytics**: Admin Overview KPIs, Event Management (with cover image uploads via `/api/events/upload-image`), Booking Management (`/api/admin/bookings`), User Management & Booking History (`/api/admin/users`), Ticket Verification, and time-series Analytics (`/api/admin/analytics`).
- **Verified Event Reviews**: Confirmed attendees can rate (1–5) and review events once completed.

---

## Project Structure

```text
gatherly/
├── backend/
│   ├── alembic/                  # Database migrations
│   ├── app/
│   │   ├── core/                 # Config, DB session, security, middleware, logging, exceptions
│   │   ├── dependencies/         # JWT & RBAC FastAPI dependencies
│   │   ├── models/               # SQLAlchemy 2.x ORM models (UUID PKs, constraints)
│   │   ├── repositories/         # Data-access layer & row-locking queries
│   │   ├── routers/              # Thin FastAPI API routers (/api/*)
│   │   ├── schemas/              # Pydantic v2 validation & response DTOs
│   │   ├── services/             # Business logic & transaction orchestration
│   │   ├── tests/                # Pytest integration & concurrency test suite
│   │   ├── main.py               # FastAPI app factory
│   │   └── seed.py               # Idempotent local development data seeder
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/                  # Axios client (refresh interceptor) & typed endpoints
│   │   ├── components/           # Reusable UI components (EventCard, TicketCard, etc.)
│   │   ├── context/              # AuthContext & ToastContext
│   │   ├── layouts/              # Responsive Navbar + Sidebar layout
│   │   ├── pages/                # User & Admin pages
│   │   ├── routes/               # Protected & admin-only route guards
│   │   ├── tests/                # Vitest + React Testing Library tests
│   │   └── types/                # Strict TypeScript interfaces
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   └── .env.example
├── docs/                         # Architecture & AI usage docs
├── reports/                      # Automated test & coverage reports
├── docker-compose.yml
└── README.md
```

---

## Local Setup on macOS (from a fresh clone)

### Prerequisites
- **macOS** with **Homebrew**
- **Python 3.12+**
- **Node.js 20+** and **npm**
- **PostgreSQL 16** (via Homebrew or Docker Compose)

### 1. Start PostgreSQL 16 & Create Databases

**Option A — Homebrew PostgreSQL 16 (Native macOS):**
```bash
brew install postgresql@16
brew services start postgresql@16

createdb -h localhost -p 5432 gatherly
createdb -h localhost -p 5432 gatherly_test
```

**Option B — Docker Compose PostgreSQL:**
```bash
cp .env.example .env
docker compose up -d postgres
docker compose exec postgres createdb -U postgres gatherly_test
```

### 2. Configure Environment Variables
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
Update `JWT_SECRET_KEY` in `backend/.env` to a strong random string (at least 32 characters). Configure `FRONTEND_BASE_URL` (default `http://localhost:5173`), `VERIFICATION_RESEND_COOLDOWN_SECONDS` (default `60`), and optional SMTP settings (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`) for live email delivery. If using Docker Compose credentials (`postgres:postgres`), update `DATABASE_URL` and `TEST_DATABASE_URL` accordingly.

### 3. Setup Backend, Run Migrations & Seed Sample Data
```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

alembic upgrade head
python -m app.seed
```

> **Local Seed Accounts** (override via `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_USER_EMAIL`, `SEED_USER_PASSWORD`):
> - Admin: `admin@gatherly.dev` / `AdminPass123!`
> - User: `alex@gatherly.dev` / `UserPass123!`

Start the FastAPI server:
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
- Interactive Swagger UI: `http://localhost:8000/docs`
- OpenAPI JSON: `http://localhost:8000/openapi.json`

### 4. Setup & Start Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Running Automated Tests

### Backend Tests (Real PostgreSQL `gatherly_test` + Coverage)
```bash
cd backend
source .venv/bin/activate
pytest --cov=app --cov-report=term-missing
```

### Frontend Tests & Production Build
```bash
cd frontend
npm test
npm run build
```

---

## Production Deployment

### Full-Stack Docker Compose
```bash
export JWT_SECRET_KEY="$(openssl rand -hex 32)"
docker compose --profile full up -d --build
```
- Frontend (Nginx): `http://localhost:3000`
- Backend API: `http://localhost:8000`

### Production Checklist
- Set `APP_ENV=production` and `DEBUG=false` in environment variables.
- Provide a strong `JWT_SECRET_KEY` via your secret manager (never commit `.env`).
- Configure `CORS_ORIGINS` strictly to your production domain(s).
- Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `SMTP_FROM_EMAIL` for live transactional email delivery.
- Run `alembic upgrade head` before starting application workers.

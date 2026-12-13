# AI Usage & Engineering Methodology

Gatherly was engineered autonomously using Test-Driven Development (RED → GREEN → REFACTOR) across all backend and frontend phases:

- **TDD Workflow**: Failing test suites were authored and executed before implementing each phase (`test_auth.py`, `test_events.py`, `test_bookings.py`, `test_differentiators.py`, and `gatherly.test.tsx`), with dedicated Git commits for RED tests and GREEN implementations.
- **Database & Concurrency**: PostgreSQL 16 integration and multi-threaded `ThreadPoolExecutor` concurrency tests verified `SELECT ... FOR UPDATE` row-level locking against `gatherly_test`.
- **Security Controls**: Argon2id hashing (`argon2-cffi`), JWT access token revocation (`jti`), refresh token rotation, HMAC-SHA256 QR signatures, sliding-window auth rate limiting, and security response headers were implemented and verified via automated tests.

# Requirements checklist

Each item points to the code and the test that proves it.

## Infrastructure

- [x] INF-01 `docker compose up` starts db, migrate+seed, api, web: `docker-compose.yml`, `apps/*/Dockerfile`
- [x] INF-02 Config validated at boot, no start without `JWT_SECRET`: `apps/api/src/config/env.validation.ts` (`env.validation.spec.ts`)
- [x] INF-03 `.env.example` with all variables: `.env.example`
- [x] INF-04 Swagger at `/api/docs`: `apps/api/src/app.setup.ts`

## Database

- [x] DB-01 Migrations only: `apps/api/prisma/migrations`
- [x] DB-02 `timestamptz` everywhere: `apps/api/prisma/schema.prisma`
- [x] DB-03 Exclusion constraint on active bookings: `20260101000100_integrity_constraints` (`bookings-concurrency.e2e-spec.ts`)
- [x] DB-04 CHECK `end_at > start_at`, `capacity > 0`: same migration (same e2e file)
- [x] DB-05 Indexes for my bookings, availability, admin filters: same migration; EXPLAIN in `README.md`
- [x] DB-06 Idempotency table with unique `(user_id, key)`: `schema.prisma`
- [x] DB-07 Audit rows in the same transaction: `audit/audit.service.ts` (`bookings-rules.e2e-spec.ts`)
- [x] DB-08 Seed 1 admin, 20 users, 15 resources, 12k bookings: `src/seed/seed.ts`
- [x] DB-09 Utilization report in raw SQL: `reports/reports.service.ts` (`reports.e2e-spec.ts`)

## Auth

- [x] AUTH-01 Register, login, bcrypt: `auth/auth.service.ts`
- [x] AUTH-02 Access JWT 15 min in body, refresh 7 days in httpOnly Secure SameSite=Strict cookie: `auth/refresh-cookie.ts` (`auth.e2e-spec.ts`)
- [x] AUTH-03 Rotation and family revocation on reuse, hash only: `auth/refresh-token.service.ts` (`auth.e2e-spec.ts`)
- [x] AUTH-04 `logout`, `logout-all`: `auth/auth.controller.ts` (`auth.e2e-spec.ts`)
- [x] AUTH-05 `@Roles()` and guard; owner-or-admin as policy: `common/guards/roles.guard.ts`, `bookings/booking.policy.ts` (`booking.policy.spec.ts`)
- [x] AUTH-06 Login rate limit per IP and e-mail: `auth/login-throttler.guard.ts` (`login-rate-limit.e2e-spec.ts`)

## Booking rules and concurrency

- [x] BK-01 No overlap, touching allowed: exclusion constraint (`bookings-concurrency.e2e-spec.ts`)
- [x] BK-02 15 min to 4 h on a 15-minute grid: `packages/shared/src/booking-rules.ts` (`booking-rules.spec.ts`)
- [x] BK-03 Future only, 30 days ahead: same
- [x] BK-04 Working hours in office zone, DST: `packages/shared/src/office-time.ts` (`booking-rules.spec.ts`)
- [x] BK-05 Max 3 active upcoming, concurrency-safe: `bookings/bookings.service.ts`, `common/db/row-locks.ts` (`bookings-concurrency.e2e-spec.ts`)
- [x] BK-06 Cancel by owner up to 15 min before start, admin anytime, status change: `booking.policy.ts` (`bookings-rules.e2e-spec.ts`)
- [x] BK-07 Inactive resource unbookable, deactivation cancels future bookings in one transaction: `resources/resources.service.ts` (`bookings-rules.e2e-spec.ts`)
- [x] BK-08 Atomic reschedule: `bookings.service.ts` (`bookings-rules.e2e-spec.ts`)
- [x] BK-09 20 parallel requests give 1 x 201 and 19 x 409 `BOOKING_OVERLAP`: `bookings-concurrency.e2e-spec.ts`
- [x] BK-10 `Idempotency-Key` replay for 24 h: `bookings/idempotency.service.ts` (`bookings-concurrency.e2e-spec.ts`)

## API

- [x] API-01 All endpoints and roles: controllers under `apps/api/src/*`
- [x] API-02 15-minute availability slots in office zone: `resources/availability.service.ts` (`bookings-rules.e2e-spec.ts`)
- [x] API-03 Keyset pagination with opaque cursor: `common/pagination/cursor.ts` (`cursor.spec.ts`, `bookings-rules.e2e-spec.ts`)
- [x] API-04 Unified error format, constraint errors as 409: `common/filters/all-exceptions.filter.ts` (`db-error.mapper.spec.ts`)

## Frontend

- [x] FE-01 Login and register with Zod and server errors: `features/auth/LoginPage.tsx`
- [x] FE-02 Resource list, URL-synced filters, 300 ms debounce: `features/resources/ResourcesPage.tsx`
- [x] FE-03 Slot grid, range selection, office-time hint: `features/resources/ResourcePage.tsx`, `SlotGrid.tsx`, `lib/time.ts`
- [x] FE-04 My bookings with infinite scroll, cancel, reschedule: `features/bookings/`
- [x] FE-05 Admin screens behind a role guard: `features/admin/`, `auth/guards.tsx`
- [x] FE-06 In-memory token, single-flight refresh, redirect with path: `api/http-client.ts`, `auth/session.ts` (`http-client.test.ts`)
- [x] FE-07 Optimistic create and cancel with rollback on 409: `hooks/useBookingMutations.ts` (`useBookingMutations.test.tsx`)
- [x] FE-08 One idempotency key per submit attempt: `features/resources/BookingForm.tsx`
- [x] FE-09 Zod schema in its own module: `validation/booking.schema.ts`
- [x] FE-10 Loading, empty, error states and Error Boundary: `components/QueryBoundary.tsx`, `ErrorBoundary.tsx`
- [x] FE-11 Generated API types: `api/schema.d.ts`, `api/types.ts`
- [x] FE-12 Live slot updates over SSE: `hooks/useSlotEvents.ts`

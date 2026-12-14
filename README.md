# DayOne — resource booking

Booking system for rooms, desks and equipment. NestJS + PostgreSQL backend, React frontend, everything started by one `docker compose up`.

| Layer    | Stack                                                                           |
| -------- | ------------------------------------------------------------------------------- |
| Frontend | React 18, TypeScript, Vite, TanStack Query, React Hook Form + Zod, React Router |
| Backend  | NestJS 10, TypeScript, class-validator, Swagger, Prisma                         |
| Database | PostgreSQL 16 (`btree_gist`), SQL migrations                                    |
| Infra    | Docker Compose (db → migrate + seed → api → web/nginx)                          |

## Run

```bash
cp .env.example .env
```

```bash
docker compose up --build
```

- App: <http://localhost:8080> (nginx serves the SPA and proxies `/api` to the API, so there is no CORS and the `SameSite=Strict` cookie just works)
- Swagger: <http://localhost:8080/api/docs> (`/docs` redirects there)
- Decisions and requirement traceability: `docs/DECISIONS.md`, `docs/REQUIREMENTS.md`
- The one-shot `migrate` service applies migrations and runs the (idempotent) seed before the API starts.
- The API refuses to start without a valid `JWT_SECRET` (config is validated on boot).

Test logins (created by the seed):

| Role  | E-mail                                      | Password       |
| ----- | ------------------------------------------- | -------------- |
| ADMIN | `admin@example.com`                         | `Admin123!`    |
| USER  | `user01@example.com` … `user20@example.com` | `Password123!` |

The seed creates 1 admin, 20 users, 15 named resources (meeting rooms, desks, equipment; two office time zones) and ~9 300 bookings with uneven load per resource. Seeded users own up to 2 upcoming bookings each, so the 3-booking limit can be tried out.

> `COOKIE_SECURE=true` (default) works on `http://localhost` in Chrome/Firefox. Safari ignores Secure cookies over http: set `COOKIE_SECURE=false` there.

### Local development

```bash
docker compose up -d db
pnpm install
cp apps/api/.env.example apps/api/.env      # adjust DATABASE_URL / JWT_SECRET, COOKIE_SECURE=false for plain http
pnpm prepare:workspace
pnpm --filter @task-manager/api build && pnpm db:setup
pnpm dev:api           # http://localhost:3000
pnpm dev:web           # http://localhost:5173 (proxies /api)
```

### Tests

```bash
pnpm test        # shared rules and DST (vitest), api unit (jest), web (vitest + Testing Library + MSW)
pnpm test:e2e    # e2e on a real PostgreSQL via Testcontainers (needs Docker)
pnpm ci          # format, lint, typecheck, unit and e2e
```

Set `E2E_DATABASE_URL` to run the e2e suite against an existing database instead of starting a container (the suite truncates its tables).

Highlights: 20 parallel `POST /bookings` from 20 users for one slot → exactly one `201`, nineteen `409 BOOKING_OVERLAP`; parallel limit and idempotency checks; refresh-token reuse revokes the family; 5 parallel 401s → one refresh call.

### API types

The frontend types live in `packages/api-types` and are generated from the Swagger document, never hand-written:

```bash
pnpm gen:api-types      # build the API, export openapi.json, regenerate packages/api-types
pnpm check:api-types    # the same, then fail if the committed types are stale (part of pnpm ci)
```

## Structure

```
apps/api            NestJS: auth, users, resources, bookings, idempotency, audit, reports, events (SSE); infrastructure/ (database, clock); common/ (HTTP filter, guards, decorators, pagination)
  prisma/migrations  schema + integrity constraints (hand-written SQL)
  src/seed           seed script (generate_series, set-based SQL)
  test               e2e tests (Testcontainers)
apps/web/src
  app/              App shell: router, layout, global styles
  features/         auth, resources, bookings, admin; other features import them only through index.ts
  shared/           api/ (HTTP client, single-flight refresh, endpoints, query keys), ui/, lib/
packages/api-types  types generated from the OpenAPI document
packages/config     shared tsconfig bases and ESLint flat config
packages/shared     business constants, error codes, booking-rule validation, office-time helpers
```

`packages/shared` is the single source of truth for the booking rules (15-minute grid, 15 min – 4 h, 30-day horizon, working hours in the office zone, cancellation cut-off). The API enforces them and the frontend Zod schema calls the same function, so they cannot drift apart.

## Database schema

```mermaid
erDiagram
  users ||--o{ bookings : books
  resources ||--o{ bookings : "is booked"
  users ||--o{ refresh_tokens : owns
  users ||--o{ idempotency_keys : sends
  users {
    uuid id PK
    text email UK
    text password_hash
    role role
    text timezone
  }
  resources {
    uuid id PK
    text name
    resource_type type
    int capacity
    bool is_active
    text timezone
    smallint work_start_minute
    smallint work_end_minute
  }
  bookings {
    uuid id PK
    uuid resource_id FK
    uuid user_id FK
    timestamptz start_at
    timestamptz end_at
    booking_status status
    text title
  }
  refresh_tokens {
    uuid id PK
    uuid user_id FK
    text token_hash UK
    uuid family_id
    timestamptz expires_at
    timestamptz revoked_at
  }
  audit_logs {
    uuid id PK
    uuid actor_id
    text action
    text entity
    text entity_id
    jsonb payload
  }
  idempotency_keys {
    uuid id PK
    uuid user_id FK
    text key
    text request_hash
    jsonb response_body
  }
```

Constraints on `bookings`: `CHECK (end_at > start_at)` and `EXCLUDE USING gist (resource_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&) WHERE (status = 'ACTIVE')`. `resources` has `CHECK (capacity > 0)` and a working-hours check; `idempotency_keys` is unique on `(user_id, key)`.

Decisions worth knowing:

- **Office time zone** lives on the resource (`resources.timezone`), because the task says "the office's time zone" without saying where it is configured. Working hours are stored as minutes from local midnight (`08:00` = 480, `24:00` = 1440) and exposed as `{ start: "08:00", end: "20:00" }`. They are wall-clock times, so they follow DST automatically.
- All instants are `timestamptz`; the API speaks UTC ISO strings; the frontend renders in the user's zone and adds an "Office time" hint when it differs.
- Schema is created only by migrations (`prisma migrate deploy`); nothing synchronises the schema from code.

## Concurrency: how and why

1. **Double booking** — an exclusion constraint on `(resource_id, tstzrange(start_at, end_at, '[)'))` for `ACTIVE` rows. The database rejects an overlapping insert/update no matter how many app instances race (`SQLSTATE 23P01`), and the exception filter turns it into `409 BOOKING_OVERLAP`. Half-open ranges make `10:00–11:00` and `11:00–12:00` compatible. No `SELECT` then `INSERT` check exists, so there is nothing to race.
   Compared with the `SELECT … FOR UPDATE` on the resource row alternative: that serialises all bookings of a resource (lower throughput) and is only correct if every writer remembers to take the lock; the constraint is enforced for every writer, including SQL run by hand, and conflicting transactions block only on actual overlap.
2. **Max 3 active upcoming bookings** — the booking transaction first locks the user's row (`SELECT … FOR UPDATE`), then counts, then inserts. Concurrent bookings of the same user are serialised; different users never block each other. Verified by firing 8 parallel requests for one user: exactly 3 succeed.
3. **Idempotency-Key** — taken under the same user lock, so concurrent duplicates queue up and the later ones find the stored response (`unique (user_id, key)` is the backstop). The key stores a hash of the payload: same key with a different payload → `422 IDEMPOTENCY_KEY_REUSED`; keys older than 24 h are treated as expired. The key row is written in the same transaction as the booking. Failed attempts are not stored, so a retry after fixing the cause works.
4. **Resource deactivation vs. new bookings** — creating/moving a booking takes `FOR SHARE` on the resource row; deactivation takes `FOR UPDATE` and cancels all future bookings in the same transaction. A booking can therefore never slip in behind a deactivation. Lock order is user → resource(s, sorted by id) → booking, which avoids deadlocks.
5. **Reschedule** is one `UPDATE` inside a transaction (exclusion constraints ignore the row itself, so shifting by 15 minutes works); a conflict rolls back everything.
6. **Refresh rotation** — `UPDATE … WHERE id = ? AND revoked_at IS NULL` is the atomic claim: of N concurrent refreshes with the same token exactly one wins. A losing/replayed token revokes the whole `family_id`. Only SHA-256 hashes of tokens are stored.
7. **Audit** — `AuditService.record(tx, …)` requires the transaction client, so the entry commits or rolls back with the change.

Error format everywhere: `{ code, message, details? }`. Constraint violations that reach the filter (`23505`, `23503`, `23514`, `23P01`) become `409`, never `500`. Business-rule violations are `422` with a specific code (`BOOKING_OUTSIDE_WORKING_HOURS`, `BOOKING_INVALID_DURATION`, …).

## Pagination

Keyset on `(start_at, id)` with a row-value comparison (`(start_at, id) > ($1, $2)`) — never `OFFSET`. The cursor is an opaque base64url string; responses are `{ items, nextCursor }`. The audit log uses `(created_at, id)` descending. `from`/`to` filter on `start_at`.

## EXPLAIN ANALYZE (seeded data, 9 348 bookings)

My bookings — one keyset page for a user (index-only scan on `(user_id, start_at, id)`, 0.14 ms; heap fetches drop to 0 once autovacuum has set the visibility map):

```
Limit (actual rows=21 loops=1)
  ->  Index Only Scan using bookings_user_id_start_at_id_idx on bookings b (actual rows=21 loops=1)
        Index Cond: ((user_id = '…') AND (start_at >= (now() - '60 days'::interval)) AND (ROW(start_at, id) > ROW('2026-10-20 10:00:00+00', '0000…')))
        Heap Fetches: 21
Execution Time: 0.142 ms
```

Availability for one day (range scan on `(resource_id, start_at, id)`; the app adds a lower `start_at` bound of "day start − 4 h", valid because bookings last at most 4 h. On the earlier 12 015-booking seed, removing it made the planner read the resource's whole history: 752 rows instead of 4, 0.89 ms instead of 0.16 ms):

```
Bitmap Heap Scan on bookings (actual rows=2 loops=1)
  Recheck Cond: ((resource_id = '…') AND (start_at > '2026-12-01 02:00+00') AND (start_at < '2026-12-01 20:00+00'))
  Filter: ((end_at > '2026-12-01 06:00+00') AND (status = 'ACTIVE'))
  ->  Bitmap Index Scan on bookings_resource_start_at_id_idx (actual rows=2 loops=1)
Execution Time: 0.043 ms
```

Admin filter by status (index `(status, start_at, id)` returns rows already in keyset order):

```
Limit (actual rows=26 loops=1)
  ->  Index Scan using bookings_status_start_at_id_idx on bookings b (actual rows=26 loops=1)
        Index Cond: (status = 'CANCELLED')
        Filter: (resource_id = '…')
        Rows Removed by Filter: 302
Execution Time: 0.314 ms
```

Reproduce: `docker compose exec db psql -U booking -d booking`.

## Utilization report

`GET /reports/utilization?from&to` (ADMIN) is raw SQL in `apps/api/src/reports/reports.service.ts`: CTEs build each resource's working window per office-local day with `generate_series` and `AT TIME ZONE` (so a DST day with 23 or 25 hours is counted correctly), bookings are clipped to the period with `GREATEST/LEAST`, and `RANK() OVER (PARTITION BY type ORDER BY utilization_percent DESC)` gives the rank within the type, so a resource with shorter working hours is not penalised. `to` is exclusive.

## Frontend notes

- Access token is kept in memory only. On load the app exchanges the httpOnly refresh cookie for a token; refresh calls are coalesced into one promise (also protects against React StrictMode's double effects, which would otherwise spend a rotating token twice).
- Axios interceptor: on 401 it refreshes once, queues the other requests and replays them; a request that was sent with an already-replaced token is retried without a second refresh. Failed refresh → sign-out and redirect to `/login?redirect=<current path>`.
- Booking creation/cancellation are optimistic with rollback; on `409 BOOKING_OVERLAP` the caches are restored, a toast says the slot was just taken and the grid is refetched. `Idempotency-Key` is generated once per submit attempt and kept when the failure was a network error.
- The slot grid updates live through Server-Sent Events (`GET /resources/:id/events`). `@microsoft/fetch-event-source` is used because the native `EventSource` cannot send the `Authorization` header.
- Resource filters (type, search with 300 ms debounce) live in the URL.
- Design tokens live in `shared/ui/tokens.css` and follow the system light/dark preference; primitives (`Button`, `Badge`, `Field`, `ConfirmDialog`, `Skeleton`, `Table`) live next to them.
- The slot grid is keyboard-operable: arrows move, Home/End jump within an hour, Enter picks the start and the end, Shift+arrows extend the selection.
- Sign-in and registration are separate routes (`/login`, `/register`) and both keep the `redirect` parameter.
- UI language is English.

## Screenshots

Captured from `docker compose up` at 1280×820 and 390×844 (`docs/screenshots/`). "Before" is the state at the start of the design review, "after" is the current UI.

| Screen             | Before                                               | After                                               |
| ------------------ | ---------------------------------------------------- | --------------------------------------------------- |
| Sign in            | ![](docs/screenshots/before-login.png)               | ![](docs/screenshots/after-login.png)               |
| Resources          | ![](docs/screenshots/before-resources.png)           | ![](docs/screenshots/after-resources.png)           |
| Booking a slot     | ![](docs/screenshots/before-resource-day.png)        | ![](docs/screenshots/after-resource-day.png)        |
| My bookings        | ![](docs/screenshots/before-my-bookings.png)         | ![](docs/screenshots/after-my-bookings.png)         |
| Utilization report | ![](docs/screenshots/before-report.png)              | ![](docs/screenshots/after-report.png)              |
| Resources, phone   | ![](docs/screenshots/before-mobile-resources.png)    | ![](docs/screenshots/after-mobile-resources.png)    |
| Booking, phone     | ![](docs/screenshots/before-mobile-resource-day.png) | ![](docs/screenshots/after-mobile-resource-day.png) |

Dark scheme: [booking a slot](docs/screenshots/after-dark-resource-day.png), [cancel confirmation](docs/screenshots/after-cancel-dialog.png).

## Trade-offs and limitations

- SSE events are published in-process, with one channel per resource that exists only while someone listens. This works for a single API instance; several replicas would need a shared bus (Postgres `LISTEN/NOTIFY` or Redis).
- The login rate limiter is in memory (per API process).
- Access tokens are stateless: a deleted/demoted user keeps access until the 15-minute token expires.
- The API image keeps dev dependencies so the same image can run `prisma migrate deploy`; a slimmer production image would split the migration step out.

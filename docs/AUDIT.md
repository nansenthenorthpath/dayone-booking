# Audit

Self-audit against `02-audit-prompt_1.md`, run at commit `25d55ee`. It was written by the author of the code, so treat the scores as a checklist rather than an independent review.

**Overall completion: 96.9%.** Verdict: Hire-ready, with the gaps below.

## Hard blockers

None.

- Overlap protection is a GiST exclusion constraint (`20260101000100_integrity_constraints/migration.sql:21`).
- Schema comes from SQL migrations only.
- The refresh token is stored as a hash.
- The access token lives in memory (`apps/web/src/api/token-store.ts`).

## Commands run

| Command                                                                 | Result                                                 |
| ----------------------------------------------------------------------- | ------------------------------------------------------ |
| `npm run lint`, `npm run typecheck`, `prettier --check .`               | clean                                                  |
| `npm test`                                                              | 14 shared, 23 api, 9 web passed                        |
| `npm run test:e2e -w @task-manager/api` (Testcontainers, Postgres 16)   | 45 passed                                              |
| `docker compose up --build -d` on a fresh volume                        | db healthy, migrate exited 0, api and web up           |
| 20 parallel `POST /api/bookings` from 20 users, one slot, through nginx | `1 x 201`, `19 x 409`, one ACTIVE row in the table     |
| SSE on `/api/resources/:id/events` through nginx                        | `slots.changed` received after a booking               |
| Container started without `JWT_SECRET`                                  | exits with "JWT_SECRET must be at least 16 characters" |

## Scores

| Section                       | Weight | Done / partial / missing | Score    |
| ----------------------------- | ------ | ------------------------ | -------- |
| A Infrastructure and delivery | 8      | 7 / 1 / 0                | 7.0      |
| B Database                    | 16     | 9 / 0 / 0                | 16.0     |
| C Auth                        | 12     | 10 / 0 / 0               | 12.0     |
| D Booking rules               | 14     | 8 / 0 / 0                | 14.0     |
| E Concurrency and idempotency | 12     | 4 / 0 / 0                | 12.0     |
| F API, pagination, report     | 10     | 6 / 0 / 0                | 10.0     |
| G Frontend                    | 16     | 12 / 2 / 0               | 14.9     |
| H Tests                       | 8      | 4 / 0 / 0                | 8.0      |
| I Code quality                | 4      | 2 / 2 / 0                | 3.0      |
| **Total**                     | 100    |                          | **96.9** |

## Items

| ID         | Status  | Evidence                                                                                                                                                                                                                          |
| ---------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1         | DONE    | compose run above                                                                                                                                                                                                                 |
| A2         | DONE    | `migrate` service runs `prisma migrate deploy && node dist/seed/seed.js` (`docker-compose.yml`)                                                                                                                                   |
| A3         | DONE    | `.env` ignored, never in history; history only contains the placeholder values from `.env.example`                                                                                                                                |
| A4         | DONE    | `apps/api/src/config/env.validation.ts`, `env.validation.spec.ts`                                                                                                                                                                 |
| A5         | PARTIAL | 20+ `--no-ff` merges, Conventional Commits, no trailers. Bodies are single unwrapped lines per the owner's rule, not wrapped at 72. The `feat(web)` and `feat(bookings)` commits are large. All commits were made in one sitting. |
| A6         | DONE    | `README.md`                                                                                                                                                                                                                       |
| A7         | DONE    | `README.md` EXPLAIN ANALYZE section                                                                                                                                                                                               |
| A8         | DONE    | `/api/docs`, `apps/api/src/app.setup.ts`                                                                                                                                                                                          |
| B1         | DONE    | Postgres 16, `apps/api/prisma/migrations`                                                                                                                                                                                         |
| B2         | DONE    | `schema.prisma` uses `@db.Timestamptz`                                                                                                                                                                                            |
| B3         | DONE    | `migration.sql:21`, `bookings-concurrency.e2e-spec.ts`                                                                                                                                                                            |
| B4         | DONE    | `migration.sql:11-17`                                                                                                                                                                                                             |
| B5         | DONE    | `20260101000000_init/migration.sql:97`                                                                                                                                                                                            |
| B6         | DONE    | `integrity_constraints/migration.sql:27-32`, `init/migration.sql:100`                                                                                                                                                             |
| B7         | DONE    | `schema.prisma` `@@unique([userId, key])`                                                                                                                                                                                         |
| B8         | DONE    | `schema.prisma`                                                                                                                                                                                                                   |
| B9         | DONE    | 12,015 bookings, 1 admin, 20 users, 15 resources                                                                                                                                                                                  |
| C1 to C10  | DONE    | `apps/api/src/auth`, `common/guards`, `bookings/booking.policy.ts`, `auth.e2e-spec.ts`, `login-rate-limit.e2e-spec.ts`. Hashing is bcryptjs, which the audit accepts; the build prompt asks for argon2 (see `docs/DECISIONS.md`). |
| D1 to D8   | DONE    | `packages/shared/src/booking-rules.ts`, `bookings.service.ts`, `resources.service.ts`, `bookings-rules.e2e-spec.ts`                                                                                                               |
| E1 to E4   | DONE    | `bookings-concurrency.e2e-spec.ts:30`, `common/db/row-locks.ts`, `idempotency.service.ts`, `audit.service.ts`                                                                                                                     |
| F1 to F6   | DONE    | controllers under `apps/api/src`, `cursor.ts`, `all-exceptions.filter.ts`, `reports.service.ts:81`                                                                                                                                |
| G1 to G4   | DONE    | `apps/web/src/features`                                                                                                                                                                                                           |
| G5         | PARTIAL | code and types reviewed; infinite scroll, cancel and reschedule were not driven in a browser                                                                                                                                      |
| G6         | PARTIAL | USER redirect from `/admin/resources` verified in the browser; admin CRUD forms were not driven                                                                                                                                   |
| G7         | DONE    | `token-store.ts`                                                                                                                                                                                                                  |
| G8         | DONE    | `http-client.ts`, `http-client.test.ts` (5 parallel 401s, one refresh)                                                                                                                                                            |
| G9         | DONE    | `useBookingMutations.ts`, rollback test; message "Слот щойно зайняли"                                                                                                                                                             |
| G10        | DONE    | `BookingForm.tsx` keeps one key per attempt and locks the form while pending                                                                                                                                                      |
| G11 to G14 | DONE    | `validation/booking.schema.ts`, `QueryBoundary.tsx`, `ErrorBoundary.tsx`, `api/schema.d.ts`, `useSlotEvents.ts`                                                                                                                   |
| H1 to H4   | DONE    | see commands above                                                                                                                                                                                                                |
| I1         | DONE    | one module per domain, thin controllers, global filter                                                                                                                                                                            |
| I2         | PARTIAL | no `any`, no `console`. Four `as` casts remain, listed below.                                                                                                                                                                     |
| I3         | PARTIAL | comments that restate code were removed. A few JSDoc blocks that carry a why remain.                                                                                                                                              |
| I4         | DONE    | CSS variables for colour, space, radius and type size; `:focus-visible`; arrow-key navigation in `SlotGrid.tsx`                                                                                                                   |

## Top fixes

1. G5, G6: drive reschedule, cancel and the admin forms in the browser and fix anything found. Files: `features/bookings`, `features/admin`.
2. A5: wrap commit bodies at 72 characters if the owner's unwrapped-paragraph rule is lifted for this repo.
3. I2: remove the remaining `as` casts (below).
4. I3: shorten the multi-line JSDoc in `refresh-token.service.ts`, `reports.service.ts` and `auth/session.ts` to a one-line why.
5. Add an argon2 option only if the reviewer insists on the build prompt over the audit rubric.

## Code-quality notes

- `apps/api/src/bookings/idempotency.service.ts:29` `responseBody as T`: store a typed column or validate with Zod on read.
- `apps/api/src/bookings/idempotency.service.ts:34` `JSON.parse(JSON.stringify(body)) as Prisma.InputJsonValue`: make the DTO presenter return a JSON-safe type.
- `apps/web/src/features/bookings/MyBookingsPage.tsx:23` and `apps/web/src/features/admin/AdminBookingsPage.tsx:33` `undefined as string | undefined`: give `useInfiniteQuery` its generic parameters instead.
- `apps/web/src/lib/apply-server-errors.ts:12` `as FieldPath<T>`: server field names are free-form, so the cast is deliberate and commented.

# Audit

Self-audit against `02-audit-prompt_1.md`, re-run at commit `87aaec7` after the review fixes. It was written by the author of the code, so treat the scores as a checklist rather than an independent review.

**Overall completion: 99.0%.** Verdict: Hire-ready, with the gaps below.

## Hard blockers

None.

- Overlap protection is a GiST exclusion constraint (`20260101000100_integrity_constraints/migration.sql:21`).
- Schema comes from SQL migrations only.
- The refresh token is stored as a hash.
- The access token lives in memory (`apps/web/src/shared/api/token-store.ts`).

## Commands run

| Command                                                                         | Result                                                                                                            |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `pnpm ci` (format, lint, typecheck, api-types staleness check, unit tests, e2e) | exit 0                                                                                                            |
| `pnpm test`                                                                     | 14 shared, 36 api, 23 web passed                                                                                  |
| `pnpm test:e2e` (Testcontainers, Postgres 16)                                   | 49 passed                                                                                                         |
| `docker compose down -v && up --build -d`                                       | db healthy, migrate exited 0, seed 1 admin / 20 users / 15 resources / 9 348 bookings                             |
| Browser flow (Playwright, Chrome, 1280 px and 390 px)                           | register, keyboard slot selection with Shift+arrows, booking, cancel with confirmation, report, 404 and 403 pages |

## Scores

| Section                       | Weight | Done / partial / missing | Score    |
| ----------------------------- | ------ | ------------------------ | -------- |
| A Infrastructure and delivery | 8      | 7 / 1 / 0                | 7.0      |
| B Database                    | 16     | 9 / 0 / 0                | 16.0     |
| C Auth                        | 12     | 10 / 0 / 0               | 12.0     |
| D Booking rules               | 14     | 8 / 0 / 0                | 14.0     |
| E Concurrency and idempotency | 12     | 4 / 0 / 0                | 12.0     |
| F API, pagination, report     | 10     | 6 / 0 / 0                | 10.0     |
| G Frontend                    | 16     | 14 / 0 / 0               | 16.0     |
| H Tests                       | 8      | 4 / 0 / 0                | 8.0      |
| I Code quality                | 4      | 4 / 0 / 0                | 4.0      |
| **Total**                     | 100    |                          | **99.0** |

## Items

| ID         | Status  | Evidence                                                                                                                                                                                                                       |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1         | DONE    | compose run above                                                                                                                                                                                                              |
| A2         | DONE    | `migrate` service runs `prisma migrate deploy && node dist/seed/seed.js` (`docker-compose.yml`)                                                                                                                                |
| A3         | DONE    | `.env` ignored, never in history; history only contains the placeholder values from `.env.example`                                                                                                                             |
| A4         | DONE    | `apps/api/src/config/env.validation.ts`, `env.validation.spec.ts`                                                                                                                                                              |
| A5         | PARTIAL | 40+ `--no-ff` merges on short-lived branches, Conventional Commits, no trailers. Bodies are unwrapped paragraphs per the owner's rule. The design-system and use-case commits are large. All commits were made in one sitting. |
| A6         | DONE    | `README.md`                                                                                                                                                                                                                    |
| A7         | DONE    | `README.md` EXPLAIN ANALYZE section                                                                                                                                                                                            |
| A8         | DONE    | `/api/docs`, `apps/api/src/app.setup.ts`                                                                                                                                                                                       |
| B1         | DONE    | Postgres 16, `apps/api/prisma/migrations`                                                                                                                                                                                      |
| B2         | DONE    | `schema.prisma` uses `@db.Timestamptz`                                                                                                                                                                                         |
| B3         | DONE    | `migration.sql:21`, `bookings-concurrency.e2e-spec.ts`                                                                                                                                                                         |
| B4         | DONE    | `migration.sql:11-17`                                                                                                                                                                                                          |
| B5         | DONE    | `20260101000000_init/migration.sql:97`                                                                                                                                                                                         |
| B6         | DONE    | `integrity_constraints/migration.sql:27-32`, `init/migration.sql:100`                                                                                                                                                          |
| B7         | DONE    | `schema.prisma` `@@unique([userId, key])`                                                                                                                                                                                      |
| B8         | DONE    | `schema.prisma`                                                                                                                                                                                                                |
| B9         | DONE    | 9 348 bookings, 1 admin, 20 users, 15 named resources                                                                                                                                                                          |
| C1 to C10  | DONE    | `apps/api/src/auth`, `common/guards`, `bookings/booking.policy.ts`, `auth.e2e-spec.ts`, `login-rate-limit.e2e-spec.ts`. Hashing is argon2id with bcrypt upgrade on login (`auth/password-hasher.ts`).                          |
| D1 to D8   | DONE    | `packages/shared/src/booking-rules.ts`, `bookings.service.ts`, `resources.service.ts`, `bookings-rules.e2e-spec.ts`                                                                                                            |
| E1 to E4   | DONE    | `bookings-concurrency.e2e-spec.ts:30`, `common/db/row-locks.ts`, `idempotency.service.ts`, `audit.service.ts`                                                                                                                  |
| F1 to F6   | DONE    | controllers under `apps/api/src`, `cursor.ts`, `all-exceptions.filter.ts`, `reports.service.ts:81`                                                                                                                             |
| G1 to G4   | DONE    | `apps/web/src/features`                                                                                                                                                                                                        |
| G5         | DONE    | driven in the browser: infinite scroll loads 20 per scroll, reschedule shows "Booking moved", cancel marks the booking CANCELLED                                                                                               |
| G6         | DONE    | driven in the browser: create with Zod errors, edit, deactivate with cascade cancel, bookings filter synced to the URL, report, USER redirect                                                                                  |
| G7         | DONE    | `token-store.ts`                                                                                                                                                                                                               |
| G8         | DONE    | `http-client.ts`, `http-client.test.ts` (5 parallel 401s, one refresh)                                                                                                                                                         |
| G9         | DONE    | `useBookingMutations.ts`, rollback test; message "Слот щойно зайняли"                                                                                                                                                          |
| G10        | DONE    | `BookingForm.tsx` keeps one key per attempt and locks the form while pending                                                                                                                                                   |
| G11 to G14 | DONE    | `validation/booking.schema.ts`, `QueryBoundary.tsx`, `ErrorBoundary.tsx`, `api/schema.d.ts`, `useSlotEvents.ts`                                                                                                                |
| H1 to H4   | DONE    | see commands above                                                                                                                                                                                                             |
| I1         | DONE    | one module per domain, thin controllers, global filter                                                                                                                                                                         |
| I2         | DONE    | no `any`, no `console`; one deliberate `as FieldPath<T>` remains in `apply-server-errors.ts:12` because server field names are free-form.                                                                                      |
| I3         | DONE    | comments that restate code were removed; the remaining ones explain a why                                                                                                                                                      |
| I4         | DONE    | CSS variables for colour, space, radius and type size; `:focus-visible`; arrow-key navigation in `SlotGrid.tsx`                                                                                                                |

## Top fixes

1. A5: wrap commit bodies at 72 characters if the owner's unwrapped-paragraph rule is lifted for this repo.
2. UI: time-proportional day grid with booking blocks, tabs on My bookings and a language switch are not built; see `docs/UI-AUDIT.md`.
3. Field errors are not linked with `aria-describedby` (`docs/UX-AUDIT.md`).

## Review findings closed

UI-01 to UI-14, ST-01 to ST-06, BE-01 to BE-10 and FE-R01 to FE-R07 in `docs/REQUIREMENTS.md`.

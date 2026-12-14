# Product and flow audit

Judged only against SPEC.md (`Завдання 1.md`). Readiness: **88 / 100**.

**Strengths:** database-level overlap protection with a concurrency test; idempotent create and reschedule with typed audit events; keyset pagination with EXPLAIN evidence.
**Blockers (none critical):** no live-DST-day browser check, no login rate-limit message in the UI, the slot grid is not a time-proportional day view.

| Area                     | Status  | Findings                                                                                                                                                                                                                                               |
| ------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Discovery                | Strong  | Type filter and 300 ms search in the URL (`ResourcesPage.tsx`); inactive resources are badged and not bookable (`ResourcePage.tsx`); capacity and hours are on the card.                                                                               |
| Availability and time    | Strong  | Slots generated in the office zone by the API; the page shows the user zone and an office-time hint; past slots are disabled; the date picker is capped at 30 days (`ResourcePage.tsx`). DST days are covered by API unit tests, not by a browser run. |
| Race conditions          | Strong  | `bookings-concurrency.e2e-spec.ts` (parallel creates, replay header, oversized key); optimistic rollback and the Ukrainian conflict toast (`useBookingMutations.ts`); SSE refreshes the grid.                                                          |
| Booking flow and forms   | Strong  | Three steps: pick range, type a title, book. Zod mirrors server rules (`booking.schema.ts`). Server errors map to fields.                                                                                                                              |
| Self-service             | Strong  | Reschedule is atomic (e2e); Cancel is disabled with a reason inside the cutoff, and confirmed before sending (`MyBookingsPage.tsx`).                                                                                                                   |
| Admin                    | Partial | Deactivation confirms and cancels future bookings, but the dialog does not state how many bookings (the count is not in the API response before the action). Filters and pagination work. USER is blocked at the route (403 page) and at the API.      |
| Security and reliability | Strong  | Token in memory; single refresh for parallel 401s; refresh reuse revokes the family; argon2id. Partial: a 429 from login shows the server message but has no dedicated UI copy.                                                                        |
| Out of scope per spec    | n/a     | Payments, reminders, waitlists, recurring bookings, buffers, calendar sync.                                                                                                                                                                            |

## Action plan

- **P0:** none open.
- **P1:** show the number of bookings that deactivation will cancel (needs a read endpoint or a count in the resource payload). Dedicated copy for a rate-limited login.
- **P2:** time-proportional day grid with booking blocks; drag selection.

## Needs verification

- DST days in a browser: set the date to the last Sunday of March or October for an `Europe/Kyiv` resource and confirm 92 or 100 quarter-hour slots appear without gaps (`pnpm --filter @task-manager/web dev`).

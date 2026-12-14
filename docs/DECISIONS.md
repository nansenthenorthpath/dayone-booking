# Decisions

Where the task leaves room, the stricter reading was chosen.

| Topic               | Decision                                                                                                                                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Package manager     | npm workspaces. The task does not mandate one and npm needs no extra tooling.                                                                                                                                                  |
| ORM                 | Prisma for models and transactions; migrations are hand-written SQL because the exclusion constraint and check constraints are not expressible in the Prisma schema. Raw SQL is used for locks, keyset queries and the report. |
| Office time zone    | Stored on the resource (`resources.timezone`). Working hours are minutes from local midnight, so they follow DST.                                                                                                              |
| Rule violations     | `422` with a specific code. Database constraint violations that reach the filter are `409`, as the task requires.                                                                                                              |
| Limit of 3 bookings | Counts active bookings that start in the future; enforced under a row lock on the user.                                                                                                                                        |
| Reschedule          | Only the author may move a booking; an admin can cancel but not move. A started booking cannot be moved.                                                                                                                       |
| Idempotency         | Scoped per user, keyed by a payload hash; a different payload under the same key is `422`. Only successful creates are stored.                                                                                                 |
| Password hashing    | bcryptjs (cost 10), pure JavaScript so Alpine images need no native build.                                                                                                                                                     |
| API types           | Generated with `openapi-typescript` into `apps/web/src/api/schema.d.ts` instead of a separate `api-types` package; derived request and query types are picked from it.                                                         |
| Web layout          | `api/`, `auth/`, `components/`, `features/`, `hooks/`, `lib/`, `validation/` under `apps/web/src`.                                                                                                                             |
| UI language         | English, as chosen by the project owner. The slot-conflict toast reads "The slot was just taken by someone else".                                                                                                              |
| Live updates        | Server-Sent Events through `@microsoft/fetch-event-source` because the access token travels in the `Authorization` header.                                                                                                     |

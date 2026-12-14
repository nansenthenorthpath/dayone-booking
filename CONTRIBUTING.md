# Contributing

- TypeScript strict with `noUncheckedIndexedAccess`; no `any`, no `console.*`, no `as` casts to silence the compiler.
- Run `pnpm lint`, `pnpm typecheck` and the relevant tests before every commit; `pnpm ci` runs all of them.
- Booking rules and error codes live in `packages/shared` and are imported by both the API and the web app.
- Comments explain why, never what. No banners, no commented-out code, no signature-repeating JSDoc.
- Controllers parse input and call a use case (writes) or a query service (reads). Authorization and role decisions live in policies and guards.
- Writes run inside `TransactionRunner.run`, and audit rows are written with its `audit(event)` so a change and its typed audit event commit together.
- Prisma access for bookings lives in `BookingRepository`; locks come from `infrastructure/database/row-locks.ts` in the order user, resources (sorted), booking.
- Schema changes go through SQL migrations only.
- Commits follow Conventional Commits with a scope, imperative subject up to 72 characters, one logical change each. Work happens on `feat/*`, `fix/*`, `test/*`, `chore/*` or `docs/*` branches merged into `main` with `--no-ff`.
- Backend types for the frontend are generated: `pnpm gen:api-types`.

# Conventions

- TypeScript strict with `noUncheckedIndexedAccess`; no `any`, no `console.*`, no `as` casts to silence the compiler.
- Run `npm run lint`, `npm run typecheck` and the relevant tests before every commit; `npm run ci` runs all of them.
- Booking rules and error codes live in `packages/shared` and are imported by both the API and the web app.
- Comments explain why, never what. No banners, no commented-out code, no signature-repeating JSDoc.
- Controllers parse input, call a service and map the result. Authorization lives in policies and guards.
- A data change and its audit row are written through the same transaction client.
- Schema changes go through SQL migrations only.
- Commits follow Conventional Commits with a scope, imperative subject up to 72 characters, one logical change each. Work happens on `feat/*`, `fix/*`, `test/*`, `chore/*` or `docs/*` branches merged into `main` with `--no-ff`.
- Backend types for the frontend are generated: `npm run gen:api-types`.

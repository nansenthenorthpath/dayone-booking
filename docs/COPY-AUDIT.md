# Copy audit

## Scope

The UI is English only, by the project owner's choice (see `docs/DECISIONS.md`, "UI language"). The one Ukrainian string is the conflict toast `Слот щойно зайняли`, which SPEC.md quotes verbatim (`useBookingMutations.ts`). Language switch, `uk.json`/`en.json` parity and Ukrainian plural forms are therefore **not implemented**: the 100% parity target of the prompt does not apply to a single-language app, and this is a gap against that prompt, not a defect against the spec.

## Review of the English strings

Reviewed by reading every page and component; `cspell` and Hunspell were not run.

- Sentence case, buttons start with a verb ("Book Atlas meeting room", "Cancel booking", "Move booking"), no exclamation marks, no emoji.
- Raw enums are mapped through `shared/lib/labels.ts` (`Room`, `Upcoming`, `Past`, `Cancelled`).
- One term per concept: "booking" everywhere.
- Success toasts now name the result ("Booked Atlas meeting room · Tue 15 Dec, 09:00 – 10:00").

## Known inconsistencies

- Server messages (`ApiError.message`) are shown as is for non-conflict errors, so their wording is controlled by the API.
- "Keep it" (cancel dialog) could be "Keep booking".
- Toast "Resource deactivated; its future bookings were cancelled" uses a semicolon; a full stop would read better.

# UX and conversion audit

Readiness: **82 / 100**, counting only in-scope pillars.

## Critical blockers (all fixed in this change set)

- Unknown URLs redirected silently and admin URLs bounced a user to the home page: now 404 and 403 pages (`shared/ui/StatusPage.tsx`, `app/App.tsx`, `features/auth/guards.tsx`).
- An unknown resource id fell into the generic error state: now "Resource not found" (`ResourcePage.tsx`).
- Cancel gave no reason when it could not be used, and bookings could be started more than 30 days ahead: fixed (`MyBookingsPage.tsx`, `ResourcePage.tsx`).

## Checklist

| Pillar                      | Verdict               | Evidence                                                                                                                                                                                                |
| --------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scheduling and availability | Pass                  | SSE refresh; duration shown in the panel; limits explained in the idle panel and at the moment they are hit; zone and office-time hint.                                                                 |
| Mobile UX and speed         | Needs work            | Booking is three steps with one field and a bottom sheet; 44 px targets on touch; admin routes are code-split. No sticky bar beyond the sheet; first-load speed on throttled networks was not measured. |
| Pricing and payment         | Out of scope per spec |                                                                                                                                                                                                         |
| Trust and reassurance       | Pass                  | Pending, success and failure are visible; empty and error states offer an action; capacity, hours and zone shown.                                                                                       |
| Accessibility and polish    | Needs work            | Labels, `role="alert"`, live toasts, focus ring, dialog focus handling, reduced motion. Field errors are not linked with `aria-describedby`.                                                            |

## Top 3 quick wins

1. Link field errors with `aria-describedby` in `shared/ui/Field.tsx`.
2. Add copy for a rate-limited login (`features/auth/AuthPages.tsx`).
3. Measure first load with a throttled profile and split the charting-free bundle further if it is over 200 kB gzip.

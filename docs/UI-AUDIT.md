# UI audit

Scored against `yprompts/04-ui-audit-and-rebuild-prompt.md`, Part A. `DONE` = 1, `PARTIAL` = 0.5, `MISSING` = 0. Before screenshots: `docs/screenshots/before-*.png`; after: `docs/screenshots/after-*.png` (desktop 1280 px, phone 390 px, dark scheme for two screens).

## Result

| Section (weight)              | Before   | After    | Evidence and gaps                                                                                                                                                                                                                                                   |
| ----------------------------- | -------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1 Foundations (20%)          | 20%      | 85%      | Tokens for colour, type, space, radius, shadow and a dark scheme in `shared/ui/tokens.css`; tabular numbers via `.mono`; danger button contrast fixed for dark. Gap: slot states are classes, not their own token set; no manual theme toggle (follows the system). |
| A2 Components (15%)           | 5%       | 55%      | Button (5 variants), Badge, Field, ConfirmDialog, Skeleton, Table, EmptyState, ErrorState, Toast, one icon set (inline SVG). Missing: Combobox, Popover, Tooltip, Tabs, Sheet, Select primitive.                                                                    |
| A3 Screens (35%)              | 15%      | 70%      | All seven screens rebuilt on the tokens. Gaps: the grid is a four-column hourly grid, not a 15-minute time grid with booking blocks and a current-time line; My bookings uses a checkbox, not tabs; no admin sidebar or audit screen.                               |
| A4 States (10%)               | 20%      | 85%      | Skeletons match cards, rows and slots; empty states carry an action; errors have Try again; optimistic rows are dimmed; the conflict state is a toast.                                                                                                              |
| A5 Interaction and a11y (10%) | 30%      | 85%      | ARIA grid with arrows, Home/End, Enter, Shift+arrows; focus ring; `aria-live` toast regions; native `<dialog>` for focus trap and Escape; reduced motion honoured. Gap: no drag selection.                                                                          |
| A6 Responsive (5%)            | 20%      | 80%      | Cards and tables scroll or stack, the booking panel becomes a bottom sheet, the header collapses into a menu, 44 px targets on touch. Gap: the grid stays a grid at 390 px instead of a free-slot list.                                                             |
| A7 Polish (5%)                | 20%      | 85%      | Enum labels, derived statuses, en dash ranges, one accent, no gradients or emoji.                                                                                                                                                                                   |
| **Overall**                   | **~16%** | **~73%** | Sections under 90% are listed with reasons below.                                                                                                                                                                                                                   |

## Top fixes that were made

1. Button hierarchy (primary, secondary, ghost, danger).
2. Confirmation before cancelling and before deactivating a resource.
3. Slot states with a legend, out-of-reach fading and a selection summary.
4. Side panel that becomes a bottom sheet on narrow screens.
5. Real 404 and 403 pages, and a not-found state for an unknown resource.
6. Skeletons and actionable empty states.
7. Sortable utilization report with bars and presets.
8. Date picker limited to the 30-day horizon; Cancel disabled with a reason inside the 15-minute cutoff.
9. Header with account menu and mobile navigation.
10. Dark scheme with AA text contrast.

## Not done, and why

- **Tailwind, shadcn/ui, Lucide, Geist/Inter and the `taste-skill` install.** The app already has a token-based design system and self-hosted IBM Plex. Replacing the styling layer would rewrite every screen again for no behavioural gain, and the decision is recorded in `docs/DECISIONS.md` ("Design system").
- **Language switch (UA/EN), i18next, `no-literal-string` lint.** The project owner chose an English UI; the only Ukrainian string is the conflict toast quoted by SPEC.md. Adding i18n touches every string and is a separate piece of work.
- **15-minute DayGrid with booking blocks, drag selection, shadcn Calendar, Tabs on My bookings, admin sidebar, audit screen, theme toggle, Combobox for time zones.** Not needed by SPEC.md; recorded as follow-ups.
- **Bookings blocks with titles, "mine" state.** The availability endpoint returns only `available`, so showing other people's titles would need an API change, which the prompt forbids.

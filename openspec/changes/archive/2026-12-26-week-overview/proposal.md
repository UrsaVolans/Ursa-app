# Proposal

## Why

The month shows only a dot on a day with plans, and Today shows one day at a time. To balance a week the owner has to open its days one after another. Issue: #474.

## What Changes

- The Calendar gets the switch `Week | Month` (`docs/design-spec.md` 3.3).
- `Week` shows seven cards from Monday to Sunday with the first tasks of each day and its load next to the fullest day of the week.
- Arrows lead to the previous and the next week; a tap on a card opens the day on Today.

The owner asked for the work on 26 Dec 2026 and to have it checked and merged. The look was not drawn before, so its values are marked `(proposed)` in the design reference until the owner has seen them.

**Out of scope:** events and trips (their module does not exist yet), habits in the load, moving a task from one day to another in the week.

## Capabilities

### New Capabilities

- `calendar`: the views of the Calendar and what they show of a day.

### Modified Capabilities

None.

## Impact

- **Documents:** `docs/design-reference.md` (Calendar), `docs/design-spec.md` 3.3, `docs/product-spec.md` 3.1, code map.
- **Database schema, backup file, agent access over MCP:** not touched.

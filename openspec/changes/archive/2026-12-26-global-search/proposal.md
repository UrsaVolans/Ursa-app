# Proposal

## Why

An entry can only be found by remembering where it was written: on which day, in which project. There is no way to look for a word. Issue: #476.

## What Changes

- A search button in the header of Menu opens one field over tasks, habits, projects, project notes and day notes (`docs/design-spec.md` 2 and 6.2).
- Results stand by section and lead to the entry; `Back` returns to the same results.

The owner asked on 26 Dec 2026 for a queue of tasks to be built, checked and merged. The look was not drawn before, so its values are marked `(proposed)` in the design reference until the owner has seen them.

**Out of scope:** parts of Menu that do not exist yet, spheres and stages, search by date or status, a search button on Today.

## Capabilities

### New Capabilities

- `search`: finding an entry by its words anywhere in the application.

### Modified Capabilities

None.

## Impact

- **Documents:** `docs/design-reference.md` (Menu, Search), `docs/design-spec.md` 2 and 6.2, `docs/product-spec.md`, code map.
- **Database schema, backup file, agent access over MCP:** not touched.

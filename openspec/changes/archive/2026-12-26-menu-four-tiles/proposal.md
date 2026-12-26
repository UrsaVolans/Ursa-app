# Proposal

## Why

Remarks about the application no longer go through the sheet `Idea or bug`, and its tile stands beside `Idea catcher` with nearly the same name. Issue: #714.

## What Changes

- **BREAKING**: the tile `Idea or bug` leaves Menu together with the sheet it opened; the sheet had no other entrance (owner, 26 Dec 2026).
- Menu has four tiles, two in a row: `Habits`, `Inbox`, `Idea catcher`, `Notes`.
- The server function that filed a GitHub issue and its two settings, `URSA_GITHUB_TOKEN` and `URSA_GITHUB_REPO`, are removed.

**Out of scope:** issues filed earlier from the sheet, the look of the tiles.

## Capabilities

### New Capabilities

- `menu`: what stands in Menu and what a tap on it does.

### Modified Capabilities

None.

## Impact

- **Documents:** `docs/design-reference.md` (decisions, Menu, Settings, Menu items; the section Idea or bug is removed), `docs/design-spec.md` (2, 6.2, 6.4), `docs/product-spec.md` (3.1, 4), `docs/design-system.md`, `docs/guides/deploy.md` (environment variables), the code map and Maintenance in `AGENTS.md`.
- **Database schema, backup file, agent access over MCP:** not touched.

# Proposal

## Why

The summary panels and the sheets answer one gesture in five different ways, start with a jump and forget the speed of the finger. On 26 Dec 2026 the owner asked that all of them move equally smoothly and comfortably, following current practice. Issue: #723.

## What Changes

- One movement for the summary panels of Today, Projects and Spheres, for every bottom sheet and for the menu of a sphere (`docs/design-reference.md`, Motion).
- A pull goes on with the speed of the finger; a pull that stopped before the finger was lifted is not a flick.
- A sheet can be caught while it comes in, and its backdrop answers the finger.

The values replace approved ones, so they are marked `(proposed)` until the owner has tried them on a phone. The change is not merged before that.

**Out of scope:** the Calendar and the pages of Settings, which move sideways; the small menus, the toast and the timer; the height of a sheet that grows with its content.

## Capabilities

### New Capabilities

- `panels-and-sheets`: how the summary panels and the sheets move and answer the finger.

### Modified Capabilities

None.

## Impact

- **Documents:** `docs/design-reference.md` (Motion), `docs/design-system.md` (easing and components), code map.
- **Database schema, backup file, agent access over MCP:** not touched.

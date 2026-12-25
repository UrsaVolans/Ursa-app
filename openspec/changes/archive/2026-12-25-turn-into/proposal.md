# Proposal

## Why

An entry often turns out to be of another kind: a task that is really a habit, a note that asks for an action. Today it has to be written again by hand and the old one deleted. Issue: #694.

## What Changes

- The title of the sheet of an existing task, habit or day note is a switch `Task / Habit / Note` with its own icon; a new entry has none (owner, 25 Dec 2026).
- Another kind opens its own form in the same sheet, filled in with what both kinds have. Nothing changes before `Save`; `Undo` is offered after it (owner, 25 Dec 2026).
- The new entry starts today. The past stays: spent time, repeat marks and habit marks remain in their days and totals (owner, 25 Dec 2026).
- A habit has only a name: the form warns before `Save` when more text would be lost (owner, 25 Dec 2026).
- The time of a saved note moves from the title of its editor to the line below (owner, 25 Dec 2026).

**Out of scope:** notes of a project, turning several entries at once, moving spent time or marks to the new entry, a tool for agents.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `today`: a task, a habit and a day note turn into each other.

## Impact

- **Documents:** `docs/design-reference.md` (decisions, Task sheet, Note editor, Habit form), `docs/design-spec.md` (3.2), `docs/tech-spec.md` (3.3).
- **Database schema, backup file, agent access over MCP:** not touched; existing fields carry every state.
- **Code:** one sheet around the three forms, the switch, the rules in `lib/turn-into.ts`, one server write for both records.

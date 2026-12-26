# Proposal

## Why

An idea that is not a task has no place of its own: in Inbox it asks for a decision, among the day notes it is lost with its day. Issue: #625, with the capture of #478.

## What Changes

- Menu gets the tile `Idea catcher` and the screen `/ideas`: ideas by month on the glass panel of the notes, without tags, folders and counters (owner, 26 Dec 2026).
- One idea older than a month comes back each day under `Remember this?` with `→ Task`, `→ Project` and `Keep` (owner, 26 Dec 2026).
- `→ Task` makes a task in Inbox with one tap and offers `Undo`; `→ Project` opens New project filled in with the text (owner, 26 Dec 2026).
- An idea that has become something stands folded under `Grown` and leads to it.
- Quick add gets a third button, `Save idea`; the switch reads `One per line` and serves tasks and ideas (owner, 26 Dec 2026).
- An idea joins the kinds an entry can turn into, the global search and the backup file.

**Out of scope, stays in #625:** the iPhone Share sheet, links and pictures as parts of an idea, handing ideas over to the vault, tools for agents. The tile `Idea or bug` leaves Menu in a task of its own.

## Capabilities

### New Capabilities

- `ideas`: catching an idea, finding it again and letting it grow into a task or a project.

### Modified Capabilities

- `today`: the title of an existing entry offers `Idea` as well.
- `search`: ideas are searched and open their sheet.
- `backups`: the backup file carries ideas.

## Impact

- **Documents:** `docs/design-reference.md` (decisions, Idea catcher, Quick add, Search, Menu, Task sheet, Data and backups), `docs/design-spec.md` (2, 2.1, 2.2, 3.2, 6.2, 6.3), `docs/product-spec.md` (3.1, 3.2, 4), `docs/tech-spec.md` (3.2, 3.3, 5, 6), `docs/design-system.md`, the code map in `AGENTS.md`.
- **Database schema:** the new table `ideas`. **Backup file:** the new list `ideas`; older files stay valid. **Agent access over MCP:** not touched.

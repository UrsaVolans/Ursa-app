# Proposal

## Why

Timeline is approved with appointments at their time (`docs/design-reference.md`, Today, Timeline), but a task has only a date and a part of the day. A doctor's visit at 14:30 cannot be told apart from any other task of the day. Issue: #665.

## What Changes

- A task may have a time of day. It is set in the task sheet with a fifth segment of `Part of day` (owner, 25 Dec 2026: draft C).
- The time chooses the part of the day; a tap on any other segment clears the time and sets that part (owner, 25 Dec 2026).
- Timeline places an open task with a time by its time, ahead of the other open tasks of its part.
- The caption of a task row names the time in the place of the part of the day, in every grouping. (owner, 25 Dec 2026)
- A task without a date has no time: a time chosen on it also sets today, and removing the date removes the time. (owner, 25 Dec 2026)
- An unfinished task carried over to the next day keeps its part of the day and loses its time. (owner, 25 Dec 2026)
- A task whose time has passed today stays below `Now` with its time until it is done. (owner, 25 Dec 2026)
- Agents read the time and may set or clear it; the backup file carries it.

**Out of scope:** duration and end of an appointment, reminders and notifications, calendar import, a time of a habit, sorting of the other groupings by time.

## Capabilities

### New Capabilities

- `today`: the tasks of a day: their time, their part of the day and their place in Timeline.
- `agent-access`: what agents read and change over MCP.
- `backups`: what the backup file carries on download and upload.

### Modified Capabilities

None.

## Impact

- **Documents:** `docs/design-reference.md` (Today: caption and Timeline; Task sheet: geometry, labels, behavior), `docs/design-spec.md` (3.1 Timeline mode, 3.2 Task row), `docs/tech-spec.md` (3.3 invariants, MCP tools).
- **Database schema:** one nullable column on `tasks`; existing rows stay valid.
- **Backup file:** a new optional field of a task, on download and upload; older files stay readable.
- **Agent access over MCP:** `get_day` and the task view return the time; `add_task` and `move_task` accept it.
- **Code:** task sheet, saving of tasks and series, carry-over, drag between parts, Timeline, row caption.

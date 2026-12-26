# Design

## Context

Tasks, habits and day notes share one sheet, one Quick add and one server write that turns an entry into another. An idea needs the same, and a way to tell later what it has become.

## Goals / Non-Goals

**Goals:** an idea is written down in one step, is never lost when it grows, and asks for no upkeep.

**Non-Goals:** no states of an idea, no reminders on Today, no common table for ideas and notes.

## Decisions

- **A table of its own** (`ideas`) with the text, the day, what it has become and the day of the last `Keep`. A kind field on `day_logs` was rejected: a day note belongs to its day and its time, an idea to neither, and every reader of the notes would have to leave the ideas out.
- **The idea stays when it grows.** `grown_kind` and `grown_id` point at the new record without a foreign key, because the target lies in one of four tables. When the target was deleted, the row opens the idea itself.
- **`→ Task` uses the write that turns entries** (`server/turn-into.ts`): the task and the change of the idea are one transaction, and `Undo` returns both.
- **`→ Project` goes through the form.** The project is written by `Create` as any other, and the idea is marked right after it. A project made without looking at it was rejected: it needs a sphere and a year.
- **The idea of the day is computed** from the day and the `id` (`lib/ideas.ts`), not stored: the choice is the same on every device without a write each morning. The choice is made among the ideas as they were in the morning, so an answer does not bring the next one.
- **`One per line` serves tasks and ideas.** Two switches were rejected: the text decides, the button only names the place.

## Risks / Trade-offs

- [The mark of the idea fails after the project was created] → the idea stays in the list and the user is told that it was not saved; nothing is lost.
- [Many old ideas make the block a chore] → one a day, and any answer closes it.
- [Agents do not see ideas] → named in `docs/tech-spec.md` 6 and planned with the vault.

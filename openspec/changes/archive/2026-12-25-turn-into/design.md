# Design

## Context

Tasks, habits and day notes live in three tables and had three sheets, each with its own form and saving. Spent time refers to a task, marks refer to a habit.

## Goals / Non-Goals

**Goals:** no entry is lost or doubled; the past keeps its records; each form stays the one owner of its fields.

**Non-Goals:** no common table of entries, no link from the new entry to the old one.

## Decisions

- **One sheet hosts the three forms** (`entry-sheet.tsx`). A switch replaces the form inside it, so the sheet does not close and open again. Opening a second sheet over the first was rejected: `Cancel` would lead back to a sheet of the wrong kind.
- **A neutral set of fields passes between the forms** (`EntrySeed`): title, note, part of day, spheres, project, weekdays. A form also carries what it cannot show, so that going through a habit does not lose the note of a task.
- **One transaction on the server** inserts the new record and leaves the old one. Two writes from the client were rejected: a lost connection between them would double or lose the entry.
- **The state of the old record uses existing fields.** An open task with spent time becomes `cancelled`, which leaves the lists and stays in the totals; an open task without it is soft-deleted; a completed task is not changed; a series ends by its rule; a habit is archived. No new column is needed.
- **Conflict check as for every save:** a newer old record refuses the write, and so does `Undo` when either record was changed since.

## Risks / Trade-offs

- [The menu item is tapped by mistake] → nothing is written before `Save`, and the first kind brings its form back with its changes.
- [A running timer writes to an entry that has left] → the other kinds cannot be chosen until it is stopped.

# Design

## Context

`tasks` has `date` and `day_part`. `day_part` drives the groups, the order (`nextOrderInPart`), drag and the agent view. The borders of the parts already exist as `partOfMinutes` in `platform/src/lib/timeline.ts`, on a day that starts at 04:00. The task sheet, `task-save.ts` (single tasks and series), `autoshift.ts`, `dropPatch` and `agent-write.ts` each write `day_part`.

## Goals / Non-Goals

**Goals:** one rule for time and part, used by every writer; existing rows and files stay valid.

**Non-Goals:** no change of the order of the groupings, no time zones per task.

## Decisions

- **Column `time`, nullable text `HH:MM`, next to `day_part`.** The same form as `day_logs.time`, checked by the same Zod rule. A timestamp was rejected: the time belongs to the day in Finland, and a series has no single date.
- **`day_part` stays stored and follows the time.** Everything that groups and orders by part keeps working without a change. Computing the part on read was rejected: it touches every reader.
- **One helper for the rule**, `platform/src/lib/task-time.ts`: `placeOf({ date, part, time })` returns the part of the time, and no time without a date. The part borders move there from `timeline.ts`. All writers call it.
- **Native time input** laid invisibly over the segment, so that the tap itself opens the picker of iOS. Opening it from code (`showPicker`) is not reliable in WebKit. The input text is at least 16 px, which prevents zooming.
- **Fifth segment in `PartGroup`,** not in the shared `Segmented`, whose options are buttons only: `Segmented` receives one optional trailing slot that takes part in the thumb.
- **Row of an open task with a time in Timeline** (proposed): the time in the column of the completed line, then the checkbox and the title, with the tokens that exist.
- **Agents:** `time` is optional in `add_task` and `move_task`. A contradiction is refused, so that an agent never loses a time silently.

## Risks / Trade-offs

- [Five segments in 350 px are tight] → checked at 390 px in both themes; labels keep one line and no text shrinks below the token of the control.
- [A writer forgets the rule] → the server check of a task record refuses a time without a date or in another part.
- [The new server check meets an old client in cache] → old clients never send `time`; the check allows its absence, and a saved part without `time` clears it.

## Migration Plan

`bun run db:generate` adds the nullable column; the deployment applies it before the start. A rollback leaves an unused column.

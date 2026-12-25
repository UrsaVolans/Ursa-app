# Design

## Context

`tasks` has `date` and `day_part`. `day_part` drives the groups, the order (`nextOrderInPart`), drag and the agent view. The borders of the parts already exist as `partOfMinutes` in `platform/src/lib/timeline.ts`, on a day that starts at 04:00. The task sheet, `task-save.ts` (single tasks and series), `autoshift.ts`, `dropPatch` and `agent-write.ts` each write `day_part`.

## Goals / Non-Goals

**Goals:** one rule for time and part, used by every writer; existing rows and files stay valid.

**Non-Goals:** no change of the order of the groupings, no time zones per task.

## Decisions

- **Column `time`, nullable text `HH:MM`, next to `day_part`.** The same form as `day_logs.time`, checked by the same Zod rule. A timestamp was rejected: the time belongs to the day in Finland, and a series has no single date.
- **`day_part` stays stored and follows the time.** Everything that groups and orders by part keeps working without a change. Computing the part on read was rejected: it touches every reader.
- **One helper for the rule**, `platform/src/lib/task-time.ts`: `partOfTime(time)` gives the part of a time, `keptTime(date, part, time)` keeps a time only with a date and inside its part. The part borders move there from `timeline.ts`. All writers call it.
- **Native time input** laid invisibly over the segment, so that the tap itself opens the picker of iOS. Opening it from code (`showPicker`) is not reliable in WebKit. The input text is at least 16 px, which prevents zooming.
- **Fifth segment in `PartGroup`,** not in the shared `Segmented`, whose options are buttons only: `Segmented` receives one optional trailing slot that takes part in the thumb.
- **Row of an open task with a time in Timeline** (owner, 25 Dec 2026): the time in the column of the completed line, then the checkbox and the title, with the tokens that exist.
- **Agents:** `time` is optional in `add_task` and `move_task`. A contradiction is refused, so that an agent never loses a time silently.

## Risks / Trade-offs

- [Five segments in 350 px are tight] → checked at 390 px in both themes; labels keep one line and no text shrinks below the token of the control.
- [A writer forgets the rule] → the schema of a task record drops a time without a date or in another part, on the client and on the server. It does not refuse the record: a stale client sends whole rows, and its other changes must not be lost.
- [The new server check meets an old client in cache] → old clients never send `time`; its absence is allowed, and such a save clears the time until the client is reloaded.

## Migration Plan

`bun run db:generate` adds the nullable column; the deployment applies it before the start. A rollback leaves an unused column.

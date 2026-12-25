# Design

## Context

The Calendar is one panel with a feed of months. Tasks of a day, with occurrences of repeating tasks, come from `tasksForDay`, which Today uses.

## Goals / Non-Goals

**Goals:** a day in the week shows the same tasks as Today; the lines of the days can be compared.

**Non-Goals:** no estimates of duration, no new data.

## Decisions

- **The load is the number of tasks**, because a task has no estimated duration. Minutes were rejected: they exist only after the work.
- **Repeating tasks count**, unlike in the plan dots: here the question is how full the day is, not whether something special stands on it. Habits do not count, since they are nearly the same every day.
- **The rules live in `lib/week-overview.ts`** and call `tasksForDay`; the Calendar receives the tasks of Today, so nothing is loaded again.
- **The month feed is not mounted in `Week`** and finds its place again on return.

## Risks / Trade-offs

- [The switch takes 46 px from the months] → the week pitch stays, one row less is visible.
- [A long task and a short one weigh the same] → accepted until tasks have a duration.

# Tasks

## 1. Data and the rule

- [x] 1.1 Add `time` to `tasks` in `schema.ts` and generate the migration; verify that it applies to an empty and to a seeded test database
- [x] 1.2 Add `task-time.ts` with the rule of time, part and date; verify the borders, 01:00 and the undated task in unit tests
- [x] 1.3 Accept `time` in `collections.ts`, drop a contradictory one and refuse a malformed one; verify in `collections.test.ts`
- [x] 1.4 Carry `time` through download and upload; verify the round trip, an older file and `25:00` in `snapshot.test.ts`
- [x] 1.5 Describe the column and the invariant in `docs/tech-spec.md` 3.3; verify with `bun run check:specs` and the links check

## 2. Writers

- [x] 2.1 Save the time of single tasks and of series (in place, split, one occurrence, undated); verify each case in `task-save.test.ts`
- [x] 2.2 Drop the time on carry-over and on a drag to another part; verify in `autoshift.test.ts` and `today-board.test.ts`
- [x] 2.3 Return `time` to agents and accept it in `add_task` and `move_task`; verify every scenario of `agent-access` in the tests of the agent modules, and update the MCP table of `docs/tech-spec.md`

## 3. Task sheet

- [x] 3.1 Add the fifth segment with the time picker and the heading `Day · 14:30`; verify setting, clearing, cancelling, the undated task and one occurrence of a series in a WebKit test
- [x] 3.2 Record the segment, its labels and its behavior in `docs/design-reference.md` (Task sheet) and `docs/design-spec.md` 3.2; verify that the text matches the built sheet

## 4. Today

- [x] 4.1 Place open tasks with a time in Timeline; verify order, completed and passed ones in `timeline.test.ts`
- [x] 4.2 Draw the time in the open row and open Timeline with the next appointment in view; verify in a WebKit test at 390 px
- [x] 4.3 Name the time in the caption of a row; verify every grouping in `today-board.test.ts`
- [x] 4.4 Update Timeline and Caption in `docs/design-reference.md` and `docs/design-spec.md` 3.1; verify that the text matches the built screen

## 5. Integration

- [x] 5.1 Run `bun run check` and the screen tests of Today, the task sheet, Inbox and agents; verify that all pass
- [x] 5.2 Take screenshots of the sheet and Timeline at 390 px in both themes; verify them against the design reference and show them to the owner outside the repository

## Workflow follow-up

- Archive the change as the last commit of the pull request, once the review has no remarks, and run `bun run check:specs:ci`.

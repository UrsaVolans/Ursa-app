# Tasks

## 1. Data

- [x] 1.1 Add the table `ideas` with its migration, collection and validation; verify in `data/collections.test.ts`
- [x] 1.2 Add `lib/ideas.ts`: months, the idea of the day, ideas from Quick add; verify in unit tests
- [x] 1.3 Carry ideas in the backup file and in erasing; verify the round trip in `server/snapshot.test.ts`
- [x] 1.4 Let entries turn into ideas and ideas into other kinds in one transaction; verify in `lib/turn-into.test.ts` and `server/turn-into.test.ts`

## 2. Screens

- [x] 2.1 Build the screen with `Remember this?`, the months and `Grown`, and its tile in Menu; verify in `e2e/ideas.webkit.test.ts` and `e2e/menu.webkit.test.ts`
- [x] 2.2 Build the sheet of an idea with `→ Task`, `→ Project` and `Delete idea`; verify in `e2e/ideas.webkit.test.ts`
- [x] 2.3 Add `Save idea` and `One per line` to Quick add; verify in `e2e/quick-add.webkit.test.ts` and `e2e/ideas.webkit.test.ts`
- [x] 2.4 Add the section `Ideas` to the search; verify in `e2e/ideas.webkit.test.ts`

## 3. Documents

- [x] 3.1 Update the sections named in the proposal and the code map; verify that the texts and sizes match the built screens

## 4. Integration

- [x] 4.1 Run `bun run check` and the screen tests of Menu, Quick add, search, notes, projects and data; verify that all pass
- [x] 4.2 Take screenshots at 390 px in both themes and show them to the owner outside the repository

## Workflow follow-up

- Archive the change as the last commit of the pull request, once the review has no remarks, and run `bun run check:specs:ci`.

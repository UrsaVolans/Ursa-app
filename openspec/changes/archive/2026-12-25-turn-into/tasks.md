# Tasks

## 1. Rules and saving

- [x] 1.1 Add `lib/turn-into.ts`: what passes on and what stays; verify text, days, spent time, series and marks in unit tests
- [x] 1.2 Write both records in one transaction with the conflict check, and `Undo`; verify in `server/turn-into.test.ts` on the test database

## 2. Sheets

- [x] 2.1 Host the three forms in one sheet and add the switch with its icon; verify that a new entry has none
- [x] 2.2 Fill each form from another kind, warn about lost text and block the switch while the timer runs; verify in `e2e/turn-into.webkit.test.ts`
- [x] 2.3 Move the time of a saved note below the title; verify with the screen tests of day notes

## 3. Documents

- [x] 3.1 Update `docs/design-reference.md`, `docs/design-spec.md` 3.2, `docs/tech-spec.md` 3.3 and the code map; verify that the text matches the built sheets

## 4. Integration

- [x] 4.1 Run `bun run check` and the screen tests of the three sheets and the screens that open them; verify that all pass
- [x] 4.2 Take screenshots at 390 px in both themes and show them to the owner outside the repository

## Workflow follow-up

- Archive the change as the last commit of the pull request, once the review has no remarks, and run `bun run check:specs:ci`.

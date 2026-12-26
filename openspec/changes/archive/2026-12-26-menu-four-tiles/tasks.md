# Tasks

## 1. Application

- [x] 1.1 Remove the tile, its item in Menu items, the sheet, the server function, styles, tokens and icons; verify in `e2e/menu.webkit.test.ts`
- [x] 1.2 Move the test of the sliding thumb to another form; verify in `e2e/motion.webkit.test.ts`
- [x] 1.3 Remove `URSA_GITHUB_TOKEN` and `URSA_GITHUB_REPO` from `.env.example` and the deployment guide

## 2. Documents

- [x] 2.1 Update the sections named in the proposal; verify that no document links to the removed section

## 3. Integration

- [x] 3.1 Run `bun run check` and the screen tests of Menu, settings and motion; verify that all pass
- [x] 3.2 Take screenshots at 390 px in both themes and show them to the owner outside the repository

## Workflow follow-up

- Archive the change as the last commit of the pull request, once the review has no remarks, and run `bun run check:specs:ci`.

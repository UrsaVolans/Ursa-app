# Agent and Contributor Guide — Ursa App

This file is read by every contributor, human or AI agent, before taking a task. Tasks live in the **Issues** tab of this repository. Roles:

- **Project owner** — the author of the project. Sets priorities, makes product and design decisions, approves the actions listed in [Actions that require the owner's approval](#actions-that-require-the-owners-approval).
- **Contributor** — anyone who implements a task, human or agent. Contributors are interchangeable: any of them may take any open task, and a task may be handed from one to another at any time (see [Handing a task over](#handing-a-task-over)).
- **Reviewer** — a contributor who reviews a pull request. Any contributor may review and merge (see [Review and merge](#review-and-merge)).

## Project status

- Since 2026-12-10 the production site `ursa.sansart.me` runs the application from `platform/` (TanStack Start + React, Bun, PostgreSQL with Drizzle and Zod, Tailwind, shadcn/ui). It holds the owner's real data.
- `app/`, `server/` and the root `tests/` folder contain the **legacy prototype**: a static front end and a small Node server. It is **frozen**: no features, no bug fixes. It is kept only as a historical reference. Its deployment is stopped; the deployment and its data volume must not be deleted without the owner's approval.
- The migration is closed by one manual check on a phone (#203).
- Tasks belong to one of two milestones: **Migration to TanStack Start** (parity fixes and migration bugs) and **After migration** (new features and ideas). Tasks from both milestones may be taken when they carry the label `status: ready`. A new feature is built from the description in its issue, not from the prototype.
- Locally the project runs **without Docker**: Bun, plus PostgreSQL started from a desktop manager (DBngin). Docker is used only for deployment. See [docs/local-setup.md](docs/local-setup.md).
- Inside `platform/` use **Bun only**: no Node for running, scripts or tests. Linting and formatting use **oxlint** and **oxfmt** (`bun run lint`, `bun run format`). TypeScript stays on the latest version. Update dependencies regularly (`bun outdated`, `bun update`) instead of accumulating debt.

## Where things are

- **Tasks** — Issues. Status, priority and owner involvement are expressed by labels.
- **Plan** — [docs/tech-plan.md](docs/tech-plan.md); this repository holds the authoritative version.
- **Specifications** — `docs/`: [product](docs/product-spec.md), [design](docs/design-spec.md), [design system](docs/design-system.md), [data schema](docs/data-schema.md), [vault bridge](docs/bridge-agreement.md), [agent access (MCP)](docs/mcp.md), and the reasons for the stack in [docs/stack-decisions.md](docs/stack-decisions.md). If a specification and an issue disagree, ask in the issue; do not choose on your own.
- **Code** — `platform/`. Deployment: Dokploy builds `platform/` from `main` and publishes it at `ursa.sansart.me` ([docs/deploy.md](docs/deploy.md)).

## Code map — read only the file you need

The code is in `platform/` (TanStack Start + React, Bun, PostgreSQL through Drizzle, Tailwind). **Do not open files one after another.** Locate the place with `grep -n` and read only that part. Almost every file starts with a comment line saying what it contains and which part of the prototype it corresponds to.

### How the pieces fit together

- **Screen** — a route in `src/routes/_app/` → components in `src/components/<section>/` → React-free logic in `src/lib/`.
- **Data** — a table in `src/db/schema.ts` → a collection with its Zod schema in `src/data/collections.ts` → on screen `useCollection("…")` / `useRecords("…")` (`src/data/use-data.ts`) → on the server `src/server/records.ts`. Details: [docs/data-schema.md](docs/data-schema.md), section "Data layer".
- **New field or table** — `src/db/schema.ts` → `bun run db:generate` (the migration goes to `platform/drizzle/`; never write it by hand) → `collections.ts` → a row in `docs/data-schema.md` → check "Download everything / Upload" (`src/server/snapshot.ts` exports, `snapshot-apply.ts` imports, `src/lib/snapshot.ts`) and the agent access layer (`src/server/agent-*.ts`).
- **Days** — a day is a string such as `2026-11-27` in Finland time, and a new day starts at 04:00. Always use the functions in `src/lib/dates.ts` (`today`, `dayOf`, `addDays`, `weekday`); never recompute.

### Folders and files

| Where | What it contains |
| --- | --- |
| `src/routes/_app.tsx` | Shell: a phone-width column, sections, bottom bar |
| `src/routes/_app/index.tsx` | Today: header, day strip, month calendar, groupings, sheets, day total, day notes. The screen is exactly as tall as the window: the header stays in place and the list scrolls inside a panel (`[data-slot="today-scroll"]`), not the window |
| `src/routes/_app/habits.index.tsx` | All habits (from the Menu and from the button at the bottom of the Habits filter): active and archived, "Restore" |
| `src/routes/_app/projects.index.tsx` | Projects: list, year strip, settings sheet |
| `src/routes/_app/projects.$projectId.tsx` | Project screen |
| `src/routes/_app/habits.$habitId.tsx` | Habit page (11.4): streak, "N of M days", heat map, settings under "…" |
| `src/routes/_app/spheres.index.tsx` | Spheres and first run |
| `src/routes/_app/spheres.$sphereId.tsx` | Sphere screen (#5): header, vision, activity, projects by year; editing under "…" |
| `src/routes/_app/menu.tsx` | Menu (#332): title and a 2×3 grid of tiles (habits, inbox, "soon") |
| `src/routes/_app/diary.tsx` | Diary: year strip, feed of entries (#158); there is no bottom-bar tab, it opens by address |
| `src/routes/login.tsx`, `logout.tsx` | Sign in and sign out |
| `src/routes/mcp.ts`, `oauth.consent.tsx` | Agent access (MCP, OAuth) and the consent page |
| `src/routes/design.tsx` | `/design`: the design-system showcase (components, icons, tokens) |
| `src/components/ui/` | Shared parts: button, card, sheet, "…" menu, confirmation, field, segmented control, "Add…" button, toast, notice |
| `src/components/today/` | Today: day strip (`day-strip`; motion, snapping and loading more use the shared hook `use-strip-motion`, also used by the year strip, #330), day circle shared with the calendar (`day-circle`), month calendar (`calendar`, styles in `calendar.css`), header, filter, groupings (`today-groups`), task and habit cards and sheets (task sheet: `task-sheet` is the form, `task-sheet-actions` saves, blocks `task-sheet-time` / `-when` / `-spheres`), inbox, day total, day notes with their sheet and the "Notes" filter (`day-logs`), the day-summary pull-down (`summary-pulldown`: a panel with a filter and a scrollable list, dragged by a handle, filter and list pinned to the top; tiles in `day-summary`; styles and screen height in `summary.css`), drag and drop (`use-task-drag`, with auto-scroll at the edges) |
| `src/components/habits/` | All habits: active list and archive (`habit-list`); habit page (`habit-page`); "Year / Month" heat map (`habit-heatmap`) |
| `src/components/projects/` | Projects and the project screen: card, list, year strip (`year-strip`) and month strip, settings, links, milestones, notes and photos |
| `src/components/spheres/` | Spheres: list, sphere sheet, first run, reordering by long press; sphere screen (`sphere-screen`; activity in `sphere-activity`; projects by year in `sphere-projects`, reusing cards and the year strip from `projects/`; styles in `sphere-screen.css`); the sheet above the list with the balance wheel and weekly stars (`sphere-dash`, calculation in `lib/sphere-wheel`, slide-in in `sphere-pulldown`) |
| `src/components/menu/` | Menu (#332): section tiles (`menu-screen`) |
| `src/components/diary/` | Diary: feed of days, day card with a heart, entry sheet |
| `src/components/settings/` | Settings sheet, "Agents" section |
| `src/components/feedback/` | "Idea or bug" sheet |
| `src/components/shell/` | Bottom bar (the Menu tab replaced Diary, #332), pull-down (everywhere except Today and Diary), timer with a floating pill (`timer`, logic in `lib/timer.ts`) |
| `src/components/icons/` | Icons (`paths.ts`; new ones from Lucide in `lucide.ts`, #95), the `Icon` component, the icon picker |
| `src/lib/` | Logic without UI; every file has a test next to it (`*.test.ts`): `dates`; `today-board` (parts of the day, groupings, total); `task-sheet`; `task-save` (task-sheet writes: "Done", editing a series, rescheduling); `habits` (plus streak and heat-map cells); `heat-view`; `projects` (statuses, deadline); `milestones`; `spheres`; `autoshift`; `inbox`; `day-plan` (dots above days); `day-logs` (day notes); `calendar` (months, Monday-first grid); `links`; `format`; `snapshot`; `agent-view` / `agent-access`; `balance` (sphere balance: active day, shares, rhythm); `sphere-activity` (periods and "N of M days" on the sphere screen); `diary` (feed and prompts); `row-info` (Today row captions: "carried over N×", streak); `variants` (disputed design variants, "Variant 2", switchable on a device from Settings); `day-summary` (day summary: streak, week, sheet spring, deciding whether a gesture belongs to the sheet or to scrolling, edge auto-scroll); `sphere-wheel` (balance wheel and weekly stars) |
| `src/data/` | Data layer: `collections.ts`, `use-data.ts`, server functions `*-fns.ts`, assembly of Today (`use-today-board`, `today-data`), `planned-days`, `use-autoshift` |
| `src/db/` | Tables (`schema.ts`, `oauth-schema.ts`), connection, fictitious seed data `seed.ts` (`bun run db:seed`) |
| `src/server/` | Server only: records (`records.ts`), sign-in (`auth.ts`, `login-guard.ts`), "Download everything" (`snapshot.ts`; loading into the database in `snapshot-apply.ts`, values from the file in `snapshot-values.ts`), security headers (`security-headers.ts`: HSTS behind HTTPS, CSP in report-only mode, #328), MCP (`mcp.ts`; `agent-data.ts` reads, `agent-write.ts` writes), OAuth, feedback to Issues, project notes |
| `src/styles/` | `tokens.css` holds **all** numbers and colors of the design system (themes A, B, C, D); `app.css` connects Tailwind; the other files are per-section styles; `theme-d.css` is theme D, "Text on glass" (sky `data-slot="sky"`, glass `data-slot="panel"`) |
| `e2e/` | Screen tests in WebKit at 390 px: `<section>.webkit.test.ts`, run with `bun run test:e2e` |
| `compare/` | Screenshot comparison of the prototype and the new version (#246) |
| `prod/` | Production server and migrations for Docker |
| `drizzle/` | Database migrations, generated by `bun run db:generate` |

### Current UI terms

The interface is still in Russian until it is translated (#333). The documentation uses English names:

| Russian label | Documentation term |
| --- | --- |
| Сегодня | Today |
| Сферы | Spheres |
| Проекты | Projects |
| Дневник | Diary |
| Меню | Menu |
| Входящие | Inbox |
| Когда-нибудь | Someday |
| Привычки | Habits |
| Вехи | Milestones |
| Заметки | Notes |
| Настройки | Settings |
| Идея или баг | Idea or bug |
| Шторка | Sheet (bottom sheet) |
| Потянуть вниз | Pull-down |
| Итог дня | Day total |
| Группировки | Groupings |

### Checks before a pull request

`bun run lint` · `bun run typecheck` · `bun test src` (unit tests) · `bun run test:e2e` (screen tests; run those that touch your area). Running on a Mac: [docs/local-setup.md](docs/local-setup.md).

### Naming

- **`id`, class and `data-…` names must not be hidden by content blockers.** (Issue #35: a content blocker on the owner's phone hid the button `#addProj`.) Do not start a name with `ad` (`addX`, `ad-`, `ads`) and do not use `banner`, `sponsor`, `promo`, `popup-ad` or similar advertising words. Use `newX` or `createX` instead; a message strip is called `notice`.
- A new screen or a major part gets a new file in the appropriate folder. A new folder or a notable file gets a row in the code map above.

## Labels

| Group | Labels |
| --- | --- |
| Status | `status: ready` — may be taken · `status: in progress` — taken by a contributor · `status: in review` — a pull request is open. An open issue without a status label is backlog and is not available for pick-up. A closed issue is done. |
| Priority | `priority: high` · `priority: medium` · `priority: low` |
| Owner | `needs owner` — requires a decision or a manual action from the project owner. Contributors do not pick these tasks up. |
| Automation | `dependencies` — dependency updates opened by Dependabot |

Every task that is ready for work carries a status label and a priority label.

## Picking up a task

1. Take an issue labeled `status: ready`. When several are available, take the one with the higher priority. Skip an issue that says "Start after #N" while #N is still open, an issue labeled `needs owner`, and an issue explicitly assigned to someone else.
2. Check what is currently `status: in progress`. Do not take a task from the same zone (see below); pick another.
3. Right away set the label `status: in progress` and comment "Taking this — <your tool or model name>", so that it is visible who is working on it.
4. Read the issue and the related specifications completely. If something is unclear, do not guess: comment with the question, replace `status: in progress` with `needs owner`, and stop. The owner restores `status: ready` after answering.

## Several tasks at once

Several tasks may be in progress at the same time if they do not touch the same place.

- Every task gets its own branch from a **fresh** `main` and its own working directory, so changes do not mix: `git worktree add ../ursa-issue-<number> -b issue-<number>-short-name origin/main`.
- Tasks from the same **zone** are done one after another, even when different contributors took them:
  - **day and year strips** (the Today day strip, the year strips, the back buttons);
  - **project screen** (milestones, notes, cover and vision, project settings);
  - **global styles** (design-system migration, shared CSS changes) — while such a task is in progress, take no other task.
  If you are unsure which zone a task belongs to, ask in a comment on the issue.
- Before opening a pull request, update from `main` (`git fetch origin && git rebase origin/main`), rerun the checks and the tests, and only then open it.
- If a conflict appears in your branch after another pull request is merged, resolve it in your branch without losing anything that was already merged. If you cannot, ask in the issue.

## Handing a task over

The owner may switch between contributors at any moment, for example when a usage limit is reached. Leave every task in a state another contributor can continue:

- Commit and push the branch regularly, in small steps.
- When you stop before the task is finished, leave a comment on the issue: what is done, what remains, which files and decisions matter, how to run the checks. Keep `status: in progress` and the branch name in the comment.
- When you continue someone else's task, read that comment and the branch first, then add a comment "Continuing from <branch or pull request>".
- Usage budgets are finite. Work in small steps, read only the files you need, and do not rerun the whole test suite repeatedly.

## Review and merge

- **Any contributor may review and merge a pull request.** There is no dedicated reviewer. Prefer that the reviewer is not the author; if no one else is available, the author reviews the diff against the checklist below and records that in a comment.
- What to check:
  - the task is done completely and nothing unrelated was changed;
  - sizes come only from design-system tokens, with no raw `px` values;
  - input fields are at least 16 px;
  - names do not start with `ad…` and do not contain `banner`;
  - there are no secrets and no real personal data of the owner;
  - `bun run lint`, `bun run typecheck`, the unit tests and CI pass.
- Put remarks in a single pull-request comment, as a list. The author fixes them in the same branch; the reviewer then looks again.
- With no remarks and green CI, merge the pull request and set the issue's label accordingly (a merged pull request with `Closes #<number>` closes the issue by itself).
- Force-pushing and pushing directly to `main` are never allowed.

## Human collaborators

Human collaborators with write access follow the same rules as agents: a branch `issue-<number>-short-name` from a fresh `main`, the label `status: in progress` and a comment when taking a task, a pull request with `Closes #<number>`, then `status: in review`.

- **Never push to `main`.** `main` is protected on GitHub (direct pushes and force-pushes are blocked for everyone, including the owner), and it is deployed automatically to a site with real data. Work only through pull requests.
- The owner may assign complex tasks (large changes, migrations, animations, delicate concurrency) to a particular collaborator. An issue assigned to someone is not taken by others.
- If a task requires one of the actions listed below, the collaborator also stops and asks the owner.

## Delivering work

- Work on a separate branch: `issue-<number>-short-name`. Do not push to `main`.
- Open a pull request with `Closes #<number>` in its description.
- Put the same line, `Closes #<number>`, on its own line in the message of the commit that finishes the task. Then the issue closes after the merge into `main` even if someone else opened the pull request. If the task is not fully done, write `Refs #<number>` instead.
- Write issues, comments, pull requests and commit messages in **English**, in a formal and concise style. In a pull request describe what was done, what was not done and why, and how to verify it. Include screenshots at 390 px width for visual changes.
- Set the issue label to `status: in review`.
- If you find a bug or have an idea along the way, create a new issue and do not fix what is outside your task. A bug in the current version goes to the **Migration to TanStack Start** milestone; a new feature goes to **After migration**.

## Design system

- Sizes of text, spacing, corner radii, buttons, shadows and colors come **only from tokens** in [docs/design-system.md](docs/design-system.md): Tailwind classes (`text-body`, `p-sp-7`, `rounded-card`, `bg-card`, …) or `var(--…)`. Pixel numbers and `#RRGGBB` colors are allowed only in `platform/src/styles/tokens.css`. Arbitrary values (`p-[13px]`, `text-[#333]`) are errors, and an automated test catches them. The default Tailwind scales (`p-4`, `text-lg`) are disabled.
- If you need a size or color that is not in the scale, do not invent one: ask in a comment, the owner decides, and it is added to the tokens.
- Build a new screen or element from what already exists (card, pill, round button, sheet, toast) instead of drawing it again. These live in `platform/src/components/ui/`; the list is in the "Components" section of the design-system document.
- The legacy prototype in `app/` is frozen and does not follow these rules.

## Actions that require the owner's approval

> ⛔ If a task requires one of these actions, stop, label the issue `needs owner`, and describe in a comment exactly what you want to do.

- Deleting files, databases, branches or servers; `git push --force`; rewriting history.
- Any payments, subscriptions, purchases of domains or credits.
- Publishing anything externally: making the repository public, websites, messages to people.
- Access to the owner's notes vault, mail, banks and personal files.
- Changing server security settings: SSH, firewall, users, opening ports.
- Secrets: keys and tokens must never be written to code, commits, issues or pull requests. They belong only in `.env` (listed in `.gitignore`) or in the deployment platform's secrets.
- Personal data: real entries of the owner never enter the repository; tests use fictitious data only.

## Maintenance

- **Issue titles** read "number · what to do", where the number continues the technical plan (for example "9.3 Milestones"). Issues outside the plan need no number.
- Every issue that is ready for work has a status label and a priority label.
- Feedback sent from the in-app "Idea or bug" sheet arrives in Issues as backlog items; the owner or a delegated contributor triages them: sets priority, a milestone and, when ready, `status: ready`. The frozen prototype creates its own legacy labels when it sends feedback; remove them when they appear.
- A decision of the owner that changes a specification goes into the specification immediately; otherwise contributors will keep working from the old one.
- Keep **README.md** current: progress against the technical plan, badges, status. Update it with every notable change (a new plan milestone, a status change of a key issue, a deployment).

## General

- Language of issues, comments, pull requests, commit messages, documentation and code comments is English. The application's user interface is currently Russian; translating it is tracked separately (#333).
- Small steps and frequent commits are better than one large change.
- When in doubt, ask instead of guessing.

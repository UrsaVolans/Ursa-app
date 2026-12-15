# Technical Plan — Ursa App

> **About this plan**
> Based on the [product](product-spec.md) and [design](design-spec.md) specifications. Accepted on 2026-11-27. **This file is the authoritative version of the plan** (since 2026-11-30). Tasks are tracked in [Issues](../../../issues); a copy of the plan in the author's notes vault is refreshed monthly.

> **Decision of 2026-12-06 — the prototype becomes a full version.** See section 6, "Platform". The prototype is frozen: no features and no bug fixes. New features belong to the "After migration" milestone.

## 1. Data model — as on the server from the start

Every item is a separate record. Records are grouped into "boxes", and each box later becomes a table on the server. Details: [data-schema.md](data-schema.md).

- **Boxes:** spheres · projects · milestones · tasks · time per task · habits · habit marks · project notes · settings · outbox · backups.
- **Three rules for all records:** a permanent id (unchanged by migration) · a last-update time · deletion is a "deleted" mark, not erasure.
- **Inbox and Someday are computed, not stored.** No sphere and no project → Inbox. No date → Someday.
- **A task** may belong to several spheres; inside a project the project's spheres are filled in automatically.
- **Task rating** is a single number on a "bad → good" scale, without labels. The icon appears only on a completed task, in place of ▶. Rating is optional. The presentation (color, digits, icons) can change without reworking data. A "Show rating" setting controls visibility.
- **Milestones** (called "stages" until 2026-12-03, #96) are a separate short list on a project: name, order, "reached" with a date. They are not linked to tasks.

## 2. Data storage and protection

- Data lives in the cloud sandbox; only the author has access.
- **Every record is stored separately,** not as one large file. A save changes one task, and there is no way to "write emptiness over everything".
- Until the cloud responds, the application shows "Opening…" and saves nothing. If there is no response within 10 seconds, the data is read-only and an honest notice says that changes are not saved.
- **Automatic backups:** a full copy every hour (the last 24) and every day (the last 30), in a separate box.
- **"Download everything"** writes one file with all data. **"Upload from file"** first shows how much of each kind will be added, then merges carefully without overwriting anything. **"Erase everything"** is separate and requires double confirmation.

## 3. Bridge to the notes vault

There is one agreement: [bridge-agreement.md](bridge-agreement.md). The transports differ:

- **Cloud sandbox:** the bridge is an AI agent running a skill (on a daily briefing, on a compress command, or on request).
- **Server:** the bridge is a small script on the author's computer, with no agent and no tokens.

What goes where (decisions of 2026-11-27):

- Project tasks → the "Tasks (mirror of Ursa App)" section of the project note, in the same format as the previous task tool's mirror.
- Notes from the application → the project's "## Log", with a date.
- One-off tasks and the day plan → the daily note, section "## Plan for today — from Ursa App". Completed items are marked ✅, unfinished ▫️, with no duplicate in the task log.
- Habits go nowhere for now.

## 4. Themes

> **2026-12-13, owner decision:** theme D, "Text on glass", is developed further and is the default; themes B and C are disabled and A remains. The paragraph below describes the original prototype design; the current themes are described in [design-system.md](design-system.md).

All colors, backgrounds and shadows are one set of variables. Themes A, B and C are three such sets, switched in settings; **B is the default** (light-gray background, white cards). Common to all: Manrope, a 24 px corner radius, a soft shadow. The sphere screen with a halo of its color is identical in every theme. A changeable pastel background is in "Later".

**Large screens** (a desktop browser): the layout is the same as on a phone — a centered column. A dedicated layout (tasks and projects at once across the whole screen, perhaps charts) is in "Later".

## 5. Prototype tasks (history)

All of these were verified on a phone and a tablet on the dates shown, with adjustments made after live use recorded in the design specification.

| # | Task | State |
| --- | --- | --- |
| 1 | Bridge agreement and data schema | Done 2026-11-28 |
| 2 | Shell: an empty application with a bottom bar (Today / Projects / Spheres) and three themes. On a large screen a phone-width column is centered | Done 2026-11-28 |
| 3 | Data protection: add → download → erase → upload leaves everything in place; backups visible to the agent | Done 2026-11-28 |
| 4 | Spheres and first run: 8 classic spheres, rename, add your own | Done 2026-11-28 |
| 5 | Today: parts of the day, adding inside a block, card with −15m / +15m / "…", note on a task, completed tasks fade and are struck through, drag between blocks by long press, per-sphere day counter, day browsing and "↶ Today" | Done 2026-11-28 |
| 6 | Inbox / Someday: a box in the top bar and in task creation | Done 2026-11-28 |
| 7 | Auto-carry-over: unfinished → tomorrow; a week of carry-overs → Someday. Verified on substituted dates | Done 2026-11-28 |
| 8 | Today groupings: by part of day / sphere / project / **"Now and Later"** (an ADHD-friendly mode: 1–3 tasks are dragged to "Now", "Later" is muted, no hard limit) | Done 2026-11-29 |
| 9 | Projects: large cards and a grid, data screen, settings sheet, milestones, "next step", notes with a "notes only" feed, link to Obsidian | See below |
| 10 | Sphere screen: halo, projects, vision, activity | Open |
| 11 | Habits: 4 types × create/quit, on Today with an All / Tasks / Habits filter, heat map inside a habit | Open |
| 12 | Task rating: time stays on a completed task with a quiet rating mark; try two inputs (vertical slider and five dots) and colors that do not compete with sphere colors | Open |
| 13 | Bridge: outbox box and skill. Verified on a test project and a test day | Open |
| 14 | Test week on real tasks → fixes | Open |

Task 9 was accepted on 2026-11-29 as four independently verifiable steps:

- **9.1 (done 2026-11-29)** — project list (large cards / grid), creation and settings sheet (icon, name, vision, picture, year, deadline, spheres, Obsidian note, delete). Card details: icon and deadline ring at top right, name above the sphere, pastel without a picture, status shown as text, icon and fade; a row of five years with a floating underline; year progress as a fill under the months; the Diary tab reserved.
- **9.2 (done 2026-11-29)** — project screen in data mode: cover, icon, sphere, name, status, vision, "spent / done" badges, complete / freeze / cancel, project tasks with the "next step" on top, project spheres inherited by tasks. Open tasks always remain in the project; a task can be dragged out of "Next step" or moved through "…". The project screen also has a "Habits" block, because habits can be part of a project; the schema already links a habit to a project.
- **9.3** — Milestones (formerly "Stages").
- **9.4** — Notes: a field on the data screen, a "notes only" feed, a link to Obsidian. Agreed on 2026-11-30 ([#4](../../../issues/4)): a note is a date, a text and one photo; the feed lives inside the project (a "data / notes" switch); a "Write a note…" row with a plus on top of the feed; edit by tap, delete through "…"; `obsidian://` links in note text, and for tasks and visions they are shown by note name; where photos go in the vault is decided together with the bridge (13).
- Constraints: an image by link is not shown in the sandbox, so a cover is uploaded from the phone and compressed (links work on the server); a project activity chart goes with task 10; the progress ring remains deferred.

## 6. Platform — replacing the prototype with a full version (2026-12-06)

The interface was refined on the prototype; now it is ported **entirely and one to one** to a real platform. This is a replacement, not a second version alongside: the new Ursa takes over `ursa.sansart.me` from the prototype.

**Stack (owner decisions of 2026-12-06):**

- **TanStack Start** (React): screens and the server side of Ursa in one application, with its own `/api` and later its own `/mcp`.
- **Bun**: runtime and build.
- **PostgreSQL**: real tables instead of JSON boxes, described in **Drizzle**; incoming data is validated by **Zod**.
- **Tailwind + shadcn/ui**: the basis of the design system, built from **our own** variables: themes, Manrope, a 24 px radius, shadows, sphere colors. shadcn components are adapted to the look of Ursa, not the other way round.
- **One Postgres server for all future applications,** with a separate schema (`ursa`, later others) and a login limited to that schema for each application. The server part is separate for each application. How to link the next application with Ursa will be decided when it appears.
- **Backups to Cloudflare R2** (built-in Dokploy backups) with a second copy on the author's computer. **Setup postponed (decision of 2026-12-09): after the replacement.** Check encryption when the time comes, because backups will contain the diary.
- **Local development without Docker:** PostgreSQL through DBngin and Bun directly on the Mac. **Docker only for deployment** to Dokploy.
- **Server** (4 GB RAM, 2 ARM cores, 64 GB disk) is estimated to be sufficient with a margin; optimizations (swap, image cleanup, Postgres tuning) come closer to production.

**Prototype freeze (clarified 2026-12-06; prototype removed from the repo in #434).** The prototype is a static front end on which scenarios were refined. Its code and its Dokploy application were not changed at all: no features and no bug fixes; the single exception is stopping the application at the replacement (P6). Important prototype bugs are recorded in migration tasks as "do not repeat". All new features and ideas go to the "After migration" milestone.

**Reference — the prototype.** Each screen of the new version was compared against the prototype with side-by-side screenshots until it matched. Screenshots are produced by an agent (WebKit, phone width, [#246](../../../issues/246)). **Verification on a real phone happens only after deployment** (decision of 2026-12-09) and is done by the owner on the deployed version (P5.15, P6). By then the prototype was stopped, and it has since been removed from the repository (#434, reachable in git history); the agent's screenshots served as the reference.

**Rollout order (decisions of 2026-12-09, with items 1, 2 and 4 rewritten the same day; there is no temporary address):**

1. **A copy of the prototype first, on the owner's computer.** The owner runs "Download everything" in the prototype settings and checks that the file opens. Until the copy is verified, the prototype is not stopped. The database file `ursa.sqlite` is not taken from the server (decision of 2026-12-10): "Download everything" is enough, and the database remains in the `ursa-data` volume anyway. Agents do not open the prototype's real data.
2. **The prototype is stopped, not deleted.** Auto-deploy of its Dokploy application is turned off (otherwise a push to `main` could start it again) and the application is stopped; the `ursa-data` volume stays. The new version goes **directly to `ursa.sansart.me`**, with no temporary address and no "alongside the prototype" stage.
3. **Data is not migrated.** The owner starts Ursa from scratch; "Download everything" from the prototype is not needed for that (the copy from step 1 is an archive, not a transfer). The old prototype database (SQLite, `ursa-data` volume) remains as an archive.
4. **The owner checks the new version on a phone** at `ursa.sansart.me` (the P5.15 comparison moves here); differences become new tasks in this milestone. The owner has to sign in again: the cookie name is the same (`ursa_session`), but the prototype's sessions do not exist in the new database.
5. **Rollback:** remove the domain from the new application and switch the prototype application back on (one button; the volume is in place). Deleting the prototype application and volume requires a separate approval from the owner.
6. `shared-infra` exists in Dokploy as shared infrastructure for applications (Postgres); the service name, the `ursa` schema and the schema-limited login are fixed in P6. The sign-in password is the same as the prototype's (stored in Dokploy secrets, never in the repository). Backups to R2 come later.

**Where mistakes are possible.** Do not stop the prototype until the copy is saved and opened. After stopping, rollback is one step, so the prototype application and its `ursa-data` volume must not be deleted (at least a week after the replacement). Agents know React and Start less well than plain JavaScript, so work in small steps and verify.

**Tasks** belong to the milestone "Migration to TanStack Start" in Issues, summarized in [#175](../../../issues/175). A line "Start after" in a task means: do not take it until those tasks are closed.

- [x] **P1. Skeleton and local setup** ([#171](../../../issues/171)): TanStack Start + Bun, Postgres through DBngin, `.env.example`, setup instructions.
- [x] **P1.1 Automated tests** ([#183](../../../issues/183)): `bun test` for logic, Playwright WebKit for screens, in CI.
- [x] **P2. Tables** ([#172](../../../issues/172)): the `ursa` schema in Drizzle, fictitious test data.
- [x] **P2.1 Dates and links** ([#184](../../../issues/184)): new day at 04:00, Finland time, links, with tests.
- [x] **P2.2 Sign-in** ([#185](../../../issues/185)): password, sessions in Postgres.
- [x] **P2.3 Data layer** ([#186](../../../issues/186)): server functions + Zod + TanStack Query; read-only without a network.
- [x] **P3. Tokens and themes** ([#173](../../../issues/173)); **P3.1 Components** ([#187](../../../issues/187)); **P3.2 Icons** ([#188](../../../issues/188)); [design-system.md](design-system.md) is rewritten for Tailwind.
- ~~**P4. Data migration** ([#174](../../../issues/174))~~ — dropped (decision of 2026-12-07): prototype data is not migrated and the new Ursa starts with an empty database.
- [x] **P5. Screens at parity:** P5.1 shell ([#189](../../../issues/189)) → P5.2 first run and Spheres ([#190](../../../issues/190)) → P5.3 day strip ([#191](../../../issues/191)) → P5.4 parts of the day and cards ([#192](../../../issues/192)) → P5.5 task sheet ([#193](../../../issues/193)) → P5.6 groupings and drag ([#194](../../../issues/194)) → P5.7 inbox and auto-carry-over ([#195](../../../issues/195)) → P5.8 Projects ([#196](../../../issues/196)) → P5.9 project screen ([#197](../../../issues/197)) → P5.10 milestones ([#198](../../../issues/198)) → P5.11 notes and photos ([#199](../../../issues/199)) → P5.12 habits ([#200](../../../issues/200)) → P5.13 settings ([#201](../../../issues/201)) → P5.14 "Idea or bug" ([#202](../../../issues/202)).
- [ ] **P5.15 Comparison with the prototype** ([#203](../../../issues/203)): side-by-side screenshots by an agent ([#246](../../../issues/246)); a phone check by the owner on the deployed version (`ursa.sansart.me`, empty database); differences become new tasks.
- [x] **P6. Deployment and replacement** ([#176](../../../issues/176)) — rolled out on 2026-12-10: Dockerfile on Bun (#252), a copy of the prototype data on the owner's computer, the prototype stopped, the application in Dokploy at `ursa.sansart.me`, the database in `shared-infra`, a rollback plan. Backups to R2 come later. Instructions: [deploy.md](deploy.md).
- After the migration: **P7. MCP** ([#177](../../../issues/177)) — OAuth sign-in with two modes, "read only" and "read and write", without deletion ([mcp.md](mcp.md)); and all features from the "After migration" milestone.

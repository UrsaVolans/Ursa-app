# Data Schema — What the Application Stores and How

> **Origin**
> Compiled from the owner's decisions in the specifications. Confirmed on 2026-11-28.
>
> **How to read it:** every "box" is a future table on the server, and every row in a box is one record. In the original cloud sandbox the boxes lived in its cloud; on the server they became database tables, which is why migration needs no data loss.

## Rules for all records

- **Id.** Every record has a permanent random id. It does not change on migration or on upload from a file.
- **Created / Updated.** Creation time and last-edit time. When two copies are merged, the more recent edit wins.
- **Deleted.** Deletion sets a mark with a date and the record stays (it can be restored, and the server learns about the deletion).
- **Day dates** look like `2026-11-27`, in Finland time.
- **Schema version.** One for the whole application. It changes when the layout of the boxes changes, so that a future version knows how to read an old file.

## Boxes

### Spheres
Name · what it includes (a gray line) · vision · color (assigned automatically, changeable) · icon · order · archived yes/no.

On first run there are eight classic spheres of the wheel of life; they can be renamed and custom ones added.

### Projects
Name · **spheres** (one or several) · cover (a link to an image, or an uploaded one) · icon · vision · year · deadline (a date or none) · status: active / frozen / completed / closed / cancelled · **next step** (which task) · **links** (`links: [{url, title}]`; an http(s) or `obsidian://` address; the title is derived automatically — a website from its domain without network access, for example `github.com` → GitHub, Obsidian — the note name — and can be renamed by hand; links are visible only in project settings, not on the project screen) · Obsidian note (an `obsidian://…` link, displayed by note name) · order · closed at.

### Milestones
Project · name · order · reached (a date or none).

Not linked to tasks. In code and data they are `milestones`; until 2026-12-03 they were called "stages" in the interface (issue #96: only the name changed).

### Tasks

- Name · a note under the card (text, a link).
- **Spheres** (none, one or several) · **project** (or none). Inside a project, the project's spheres are filled in automatically.
- **Date** (or none) · **part of day:** morning / day / evening / any time · order.
- Status: open / done / cancelled · completed at.
- **Rating:** a number from 0 ("bad") to 100 ("good") or empty; set only on a completed task.
- For auto-carry-over: **first planned date** and the number of carry-overs.
- "Now" (task 8, 2026-11-29): **"Now" day** — the task is in "Now" only while this equals the task's date · a separate order per grouping (parts of day / spheres / projects / "Now and Later").
- **Repeat** (#84, owner decisions of 2026-12-02): `repeat` is a rule or empty: `unit` (`day` · `week` · `month` · `year`), `every` (every N), `weekdays` (for weeks: 0 = Monday … 6 = Sunday), `monthDay` (for months: the day number; in a short month the last day), and an end — `until` (a date, inclusive) or `count` (N times). The task's date is the **start of the series**. `repeatDone` lists the days of completed occurrences, `repeatSkip` the days of occurrences moved to another day (as a one-off task). Future occurrences are not stored as copies; they are computed from the date (`platform/src/lib/repeat.ts`).
  - The time of an occurrence is an ordinary "time per task" row for that task on that day.
  - A skipped occurrence stays faded on its own day. Auto-carry-over does not touch a repeating task. A repeat does not light the dot above a future day.
  - An edit (name, note, part of day, project, spheres, repeat) changes only future occurrences. If the series has a past, the old task ends the day before (`until`) with its completed occurrences and becomes "done", and the future becomes a new task with the edit. The split starts today, or tomorrow if today's occurrence is already marked, moved or has time recorded.
  - The status of the repeating task itself is "open" while the series runs and "done" when its last occurrence is marked (or when marking finds the series already over), or when an edit split it. The status of an occurrence on Today comes from `repeatDone`, not from the task's status.

Computed, not stored:

- **Inbox:** no spheres and no project.
- **Someday:** no date.
- A task may be in both. Once it gets a sphere or a project it leaves Inbox; once it gets a date it leaves Someday.

**A new day** starts at 04:00 (2026-11-29): before 04:00 "today" is still the previous day.

**Auto-carry-over** (on the first open of a new day): an open task with a past date moves to today and its carry-over counter increases by one. A task in "Now" moves to "Any time" and leaves "Now". If seven days or more have passed since the first planned date, the date is removed and the task goes to Someday. If the date is set manually, the first planned date starts again.

### Time per task
Task · day · minutes.

One record per task per day. "−15m / +15m" and the manual "Spent" field edit it. It is the source of the day counter ("4h 52m") and of time per sphere. A timer is in "Later"; when it exists it will write to the same box.

### Habits

- Name · spheres · project (or none) · part of day · color · order · archived yes/no.
- **Type:** yes/no · by time · by count · by quantity.
- **Direction:** build / quit.
- Daily goal (a number) · unit (for "by quantity": km, l, steps…) · days of the week.
- **Counts toward balance** (#151): yes / no. Turned off for duty-like habits (for example pills), so that the habit enters no balance calculation. Empty means follow the direction: "build" counts, "quit" does not. Existing habits leave the field empty and no data is rewritten.
- In code (#80): `habits/<id>` with `title`, `kind` (`yesno` · `time` · `count` · `amount`), `dir` (`build`, `quit`), `goal`, `unit`, `step` (how much one tap adds; empty means the default: 15 minutes, 1 time, and input for quantity), `weekdays` (0 = Monday … 6 = Sunday), `dayPart`, `color`, `sphereIds`, `projectId`, `archived`, `inBalance` (empty follows the direction, #151), `order`, `orderS` · `orderP` · `orderN` (order in the other groupings), `nowDay` (the day the habit was dragged to "Now"), `startDate` (the day it is assigned from), `endDate` (the day it ended; the habit is visible up to and including it).

### Habit marks
Habit · day · value (minutes, times, quantity; 1 for yes/no) · slip yes/no (for "quit").

One record per habit per day: marking again edits it instead of creating duplicates. It is the source of the heat map and the week strips.

In code (#80): `habitMarks/<habit>_<day>` with `habitId`, `day`, `value`, `slip`. The id is composed of the habit and the day, so there is always one record per habit per day. For a "quit" habit with a counter, `slip` is set when `value` exceeds `goal`.

### Project notes
Project · date · text · photo (one, or none — a reference to a record in "Photos") — decisions of 2026-11-30, task 9.4.

The text may contain `obsidian://…` links, shown by note name and opened by tap (the same in a task note and in a project vision).

In code (#4): `projectNotes/<id>` with `projectId`, `date`, `text`, `photoId` (or `null`).

### Day notes
Short entries during the day (#48, owner decisions of 2026-12-06): text only, with no spheres, project or date in the sheet. The day is the one selected on Today, and the time is the moment of writing by the Finland clock. They are separate from the diary (#158) and never enter it. They are written from the "+" on Today (the third button, "Note", in the "Task / Habit / Note" switch) and shown in a quiet "Day notes" block under the day total, newest at the bottom. Edit by tapping a row; delete through "…" in the note sheet (a `deletedAt` mark, like all records). In the vault they become timed lines in the `## Ursa App` section of the daily note, which is the bridge's job (#8).

In code (#48): `dayLogs/<id>` with `day`, `time` ("14:32"), `text`.

### Photos
An image compressed on the phone, one record per photo (`photos/<id>`). A note keeps only a reference to it, so that the notes feed loads quickly without carrying images. What to do with photos when sending to the vault is decided with the bridge (task 13).

In code (#4): `photos/<id>` with `data` (compressed JPEG/PNG/WebP) and the common record fields.

The "notes only" feed and the lines in the project's log grow from these.

### Diary
One record per day (#158): day · text · mood (1–5 or empty — for the future, #159) · ♡ "favorite day" · photo (empty — for the future, #160, a reference to a record in "Photos", as with a project note).

The record's id is the day itself, so a second entry on the same day edits the first instead of creating a duplicate. The day counts from 04:00, as everywhere. Deletion is a `deletedAt` mark; a new entry on that day removes the mark and starts from a clean page.

In code (#158): `diary/<day>` with `day` (equal to the id), `text`, `mood` (or `null`), `fav`, `photoId` (or `null`).

### Settings
Theme: A / B / C (B by default) · the Today grouping and the day it was chosen (the next morning it returns to parts of the day) · show rating yes/no · first run completed · when "Download everything" was last pressed · schema version.

### Outbox
What: a completed or cancelled task → the project's log · a reached milestone → the project's log · a note → the project's log · project · task, milestone or note · text at the time of sending · date · when delivered (or not yet).

The text at the time of sending lets the bridge find its own line in the log after an edit and tell whether it was changed by hand.

Mirrors (open tasks in a project, the plan in the daily note) do not pass through the outbox: the bridge rebuilds them from the data. See [bridge-agreement.md](bridge-agreement.md).

### Backups
Slots `h00`–`h23` (hourly) and `d00`–`d29` (daily): time, schema version, a full copy of all boxes. Written only after a real load and only if the data is not empty; at most once every two minutes.

## How the boxes lived in the sandbox cloud (task 3, 2026-11-28)

> **Since 2026-11-30 the application runs on a server** (`ursa.sansart.me`, a SQLite database, one record up to 8 MB). The sandbox limits below no longer apply; the "one item — one record" layout and the chunked backups stayed the same. The move to PostgreSQL and off-server backups is issue #18.

- Cloud limits: one record up to 256 KB, at most 25,000 records in total.
- Spheres, projects, milestones, tasks, habits, notes and the outbox are **one record per item**: `tasks/<id>`, `projects/<id>`…
- Time per task is **one record per month** (`timeLogs/2026-11`), with days inside; otherwise 25,000 would be reached within a couple of years.
- Habit marks are one record per habit per day: `habitMarks/<habit>_<day>` (task #80; the server has no 25,000-record limit, and a mark is edited as a single record). The `habitLogs` box stays in the list, empty, for old files.
- Settings are `settings/main`.
- Backups are the `backups` box: a slot header (`h00`–`h23`, `d00`–`d29`: time, number of records, number of parts) plus parts of 50,000 characters. The header is written last, when all parts are in place; old parts are deleted afterwards. Empty data is not backed up; at most once every two minutes; the daily slot is the first backup of the day.
- "Erase everything" does not touch backups and settings.
- The AI agent read the cloud directly (verified on 2026-11-28 on `settings/main`), which is how the bridge worked at the sandbox stage.

> **Later.** When tasks number in the thousands, old completed tasks should move to monthly archive records, so that the application opens quickly and stays far from the 25,000-record limit.

## PostgreSQL tables (P2, 2026-12-06)

The new platform uses the schema `ursa`. It is described in `platform/src/db/schema.ts`, with migrations in `platform/drizzle/`. Column names are `snake_case`.

| Prototype box | Table | What changed |
| --- | --- | --- |
| `spheres` | `spheres` | — |
| `projects` | `projects` + `project_spheres` | spheres in a separate table with an order (the first is the main one); `links` is jsonb |
| `milestones` | `milestones` | — |
| `tasks` | `tasks` + `task_spheres` | spheres in a separate table |
| `timeLogs/<month>` | `time_entries` | one row per task per day instead of a monthly record |
| `habits` | `habits` + `habit_spheres` | spheres in a separate table; `weekdays` is an array; new `in_balance` (#151, may be null) |
| `habitMarks` | `habit_marks` | the id is unchanged (`<habit>_<day>`), plus a ban on duplicates per habit per day |
| `projectNotes`, `photos` | `project_notes`, `photos` | — |
| `dayLogs` (a new box, #48) | `day_logs` | day notes; the prototype had no such box, and its old empty `notes` stays in `leftovers` |
| `settings/main` | `settings` (the row `main`) | — |
| `outbox` | `outbox` | — |
| `notes`, `habitLogs` (old, empty) | `leftovers` | everything without a table of its own is carried here as it is |
| — | `sessions` | new: sign-in sessions |
| — | `diary` | new (#158): a diary entry, the id is the day itself |

Record ids are the prototype's strings and do not change on transfer. Every record has `created_at`, `updated_at` and `deleted_at` (deletion is a mark). Days use the `date` type.

## Data layer (P2.3, 2026-12-06)

How the screens of the new version read and write records, identically for every screen. The code is in `platform/src/data/`.

- **Reading:** `useCollection("spheres")` returns all records of the collection, including those marked deleted (the screen filters them, as in the prototype). On the server it is loaded in advance (`loader` + `collectionQuery`), so the page arrives with its data.
- **Writing:** `const { save, remove } = useRecords("spheres")`. `save({ id, title })` edits some fields or creates a record, and `remove(id)` sets a `deletedAt` mark without erasing the record. "Created" and "updated" are set only by the server.
- **Conflict check, as in the prototype:** together with a record goes the "updated" value the screen has seen. If the server has a newer one, the record is not changed, and the screen shows the fresh one and a toast ("This record was already changed on another device — showing the fresh one, repeat your edit").
- **Instant feedback:** an edit appears on screen before the server answers. On error it is rolled back and a toast says "Could not save: record (code: …)".
- **Refetching:** when returning to the application, at most once every 15 seconds. "Pull down" calls `refreshAll(queryClient)` (on Today it is absent: there the gesture opens the day summary, and opening the summary refetches stale data — owner decision of 2026-12-13). There is no live synchronization, as in the prototype.
- **The cloud did not respond** on load: the `<CloudNotice>` strip appears, viewing is possible, and no write is sent (a toast says the cloud is unavailable).
- **Sign-in expired:** the server answers 401 and the application goes to the sign-in page by itself.
- **Input validation:** every record is checked by the Zod schema of its collection in `platform/src/data/collections.ts`. Extra or wrong fields are rejected (code `invalid`). Only a short error code is returned to the client; details go to the server log.
- **A new collection for a screen:** add a line to `collections` (a table + a schema `createInsertSchema(...).omit(server fields).strict()`) and a test for field validation. Many-to-many links (spheres of a task, a project or a habit) are added by the screen together with its collection.

## The "Download everything" file

One file: schema version · export time · all boxes in full (except backups). "Upload from file" reads the same file. It first shows how many records of each kind will be added or updated, then merges by id: the fresher edit wins and nothing is overwritten.

In the new version (P5.13) the same file is produced and read by `platform/src/lib/snapshot.ts` and `platform/src/server/snapshot.ts` (merging into the database in `snapshot-apply.ts`, mapping file values to columns in `snapshot-values.ts`). Time per task is still monthly in the file (`timeLogs`) and one row per task per day in the database. Settings are part of the file, but "Upload" does not overwrite them, as in the prototype. "Erase everything" does not touch settings. Day notes (#48) are a separate box `dayLogs` in the file; a record with an invalid time or empty text is skipped on upload.

> **Checks recorded during the build**
> - The sandbox cloud allows one record up to 256 KB and at most 25,000 records in total (found on 2026-11-28). So in task 3 backups are split into parts, and habit marks and time per task are gathered monthly into one record. The data model does not change; only how the boxes lie inside the cloud.
> - Whether project covers can be uploaded straight into the sandbox or only by link was resolved in task 9.

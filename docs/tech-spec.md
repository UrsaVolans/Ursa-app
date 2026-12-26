# Technical Specification — Ursa App

> **About this document**
> Authoritative specification of **how** Ursa App is built and operated: platform stack, architectural decisions, data model and invariants, data layer, portability and backups, agent access (MCP), and the Obsidian vault bridge.
> - Product scope and principles: [product-spec.md](product-spec.md).
> - Screens, themes, and UI tokens: [design-spec.md](design-spec.md) and [design-system.md](design-system.md).
> - Operational runbooks: [guides/local-setup.md](guides/local-setup.md) and [guides/deploy.md](guides/deploy.md).
> - Live task queue: [GitHub Issues](../../../issues). Retired prototype history: [archive/retired-specs.md](archive/retired-specs.md).

## 1. Platform Architecture and Stack

Ursa App runs in `platform/` as a full-stack web application deployed on a single server with PostgreSQL:

- **TanStack Start (React):** UI screens, server functions, `/api`, and `/mcp` in one application.
- **Bun:** runtime, package manager, test runner, and build tool (no Node inside `platform/`).
- **PostgreSQL + Drizzle + Zod:** relational tables in the `ursa` schema, schema-validated payloads, migrations generated via `bun run db:generate` into `platform/drizzle/` (never written by hand).
- **Tailwind + shadcn/ui:** strict token-only design system ([design-system.md](design-system.md)), enforced by automated CI tests (`no-raw-values.test.ts`, `tokens.test.ts`, `blur-order.test.ts`).
- **Local vs. production:** local development runs natively on macOS without Docker (Bun + DBngin PostgreSQL, [guides/local-setup.md](guides/local-setup.md)); Docker is used for production deployment ([guides/deploy.md](guides/deploy.md)).
- **Shared PostgreSQL server for future apps/modules:** dedicated `ursa` schema with a schema-limited role; upcoming Menu modules follow the **Core + Light Modules** pattern, adding only domain-specific tables that join cleanly to core records (`tasks`, `habits`, `projects`, `spheres`, calendar days) instead of duplicating task or habit engines.
- **Viewports:** centered phone-width column (`440 px`) floating over the full-viewport sky; a two-column layout for iPad and desktop is planned ([design-spec.md](design-spec.md#24-large-screens-planned)).

## 2. Key Architectural Decisions

| Topic | Decision | Reason |
| --- | --- | --- |
| Platform | **TanStack Start** (React): screens and server in one app | One cohesive TypeScript codebase for UI, server functions, and `/mcp` |
| Runtime | **Bun** | Owner's choice; fast dev/test/build toolchain |
| Database | **PostgreSQL with real tables** (not JSON boxes) | Foreign keys, balance/activity queries, and future apps sharing one server |
| Schema & validation | **Drizzle** (tables + migrations), **Zod** (API + MCP payloads) | Schema in code; one validation layer for UI and agents |
| Multi-app DB layout | **One Postgres server**, separate schema and role per app | Shared database infrastructure without coupling server processes |
| Server processes | **Separate per application** | Avoid building a premature shared backend core before a second app exists |
| Design system | **Tailwind + shadcn/ui** bound to custom tokens | Strict visual consistency and zero arbitrary values |
| Off-server backups | **Encrypted `pg_dump` to S3-compatible bucket** (R2) | Protects personal records and notes off-server |
| Local dev | **Native Bun + DBngin PostgreSQL** (no Docker on Mac) | Lighter local workflow; Docker reserved for production |
| Hosting | **Single small VPS** | Modest runtime footprint for a personal app |

**Considered and rejected:**

- **SQLite + Litestream:** less initial work, but prevents future apps from sharing the database directly.
- **PostgreSQL with JSON boxes:** awkward balance/time queries and no database-enforced foreign keys.
- **PocketBase / Supabase:** imposes external auth/access models and adds weight on a small server.
- **Separate Hono / Fastify / NestJS / FastAPI backend:** unnecessary split for a single-user full-stack app (note: agents are less familiar with TanStack Start than Express/Hono, and SSR provides limited benefit behind sign-in).
- **Premature shared core API/MCP service:** deferred until a second application actually exists.

## 3. Data Model and Invariants

**Single source of truth for columns, types, and indexes:** `platform/src/db/schema.ts` and `platform/src/db/oauth-schema.ts`. Do not duplicate column-by-column listings here.

### 3.1 Universal record rules

- **Permanent `id`:** text IDs preserved across imports, exports, and migrations.
- **Timestamps (`created_at`, `updated_at`):** set only by the server; on merge, the newer `updated_at` wins.
- **Soft deletion (`deleted_at`):** deleting marks a timestamp instead of erasing the row, keeping restoration and sync conflict tracking possible. Undo of a sphere removal clears it (`restoreSphere`); the links to projects and habits stay in place meanwhile.
- **Days (`YYYY-MM-DD`):** Finland time with a **04:00 day boundary** (before 04:00 belongs to the previous day). Always use `platform/src/lib/dates.ts` (`today`, `dayOf`, `addDays`, `weekday`).
- **Schema version:** stored in `settings.schema_version` so future exports/imports recognize older snapshot formats.

### 3.2 PostgreSQL tables (schema `ursa`)

| Table | Role |
| --- | --- |
| `spheres` | Life spheres (title, description, vision, color, icon, order, archived) |
| `projects`, `project_spheres` | Annual projects with cover, vision, deadline, status, `next_step`, `links` (jsonb), Obsidian note link, the current stage and the pinned note (`current_stage_id`, `pinned_note_id`: one of each or none; a deleted record or a finished stage does not count); many-to-many ordered sphere links |
| `milestones` | Independent project checkpoints (`reached` date or null); not linked to tasks |
| `tasks`, `task_spheres` | Flat tasks with day part, optional `time` (`HH:MM`), status, optional rating, carry-over tracking, per-grouping orders, `now_day`, and repeat rules; many-to-many sphere links |
| `time_entries` | One row per task per day (minutes); written by the Hours and Minutes fields of the task sheet and by the live floating timer, which also records its running stretches (`segments`) so parallel tasks count once in the day total |
| `habits`, `habit_spheres` | Habits (`yesno` / `count` / `time`; `dir` `build` is "At least", `quit` is "At most" and exists for `count` and `time` only; goal, free unit, weekdays, `past_plans`, `in_balance`, start/end dates, per-grouping orders, `now_day`); many-to-many sphere links |
| `habit_marks` | One row per habit per day with deterministic id `<habit>_<day>`, `value`, and `slip` flag (the limit of the day was exceeded) |
| `photos` | Compressed image payloads referenced by ID from notes and `diary` |
| `project_notes` | Project note feed entries with date, text, and up to six photos (`photo_ids`; `photo_id` holds the first). Undo of a deletion restores the note with its photos |
| `day_logs` | Timestamped short Today notes (`day`, `time`, `text`); separate from `diary` |
| `ideas` | Ideas of the Idea catcher: `text` with the title on its first line, `day` it was caught, `grown_kind` (`task`, `project`, `habit`, `note`) with `grown_id` once it has become something, `kept_day` of the last `Keep` |
| `diary` | One row per day (`id = day`); holds **Photo of the day** (`photo_id`), Today **Day state** (`mood_label`, `energy` 1–10), legacy `mood` (1–5), `fav`, and legacy standalone diary text |
| `sphere_ratings` | Optional `0–10` personal feeling rating per sphere per day (`id = <sphere>_<day>`, #155) |
| `sphere_period_notes` | Short personal note for a sphere over a week or month period (`id = <sphere>_<from>_<to>`, #545) |
| `settings` | Single row (`id = 'main'`): `theme` (Drizzle type retains legacy `"A" \| "B" \| "C" \| "D"` default `"B"`; `collections.ts` accepts `"frosted"` and `"atlas"` alongside legacy values, and `src/lib/skin.ts` resolves legacy values to `"frosted"`), `group_mode`, `show_rating`, `spheres_setup`, `last_export_at`, `schema_version` |
| `outbox` | Pending append-only vault bridge events (`task_done`, `task_cancelled`, `milestone`, `note`) with snapshot text at send time and `delivered_at` |
| `sessions` | Web sign-in sessions (cookie holds random token; DB stores hash only) |
| `agent_keys` | Deprecated API-key agent auth table retained for safety (do not drop without owner approval); replaced by OAuth |
| `leftovers` | Lossless store for legacy snapshot collections without dedicated tables (`notes`, `habitLogs`) |
| `oauth_*` (12 tables) | Better Auth MCP/OAuth tables (`oauth_user`, `oauth_session`, `oauth_account`, `oauth_verification`, `oauth_jwks`, `oauth_client`, `oauth_resource`, `oauth_client_resource`, `oauth_consent`, `oauth_refresh_token`, `oauth_access_token`, `oauth_client_assertion`) defined in `platform/src/db/oauth-schema.ts` |

### 3.3 Domain invariants not visible from column types

- **Computed views (never duplicated as tables):** the **Inbox** sheet lists open tasks without a project that have no date or no sphere (`src/lib/inbox.ts`); undated tasks of a project wait inside that project. For MCP (`get_inbox`), `inbox` lists open tasks without spheres or project and `someday` lists undated open tasks.
- **Time of a task (`src/lib/task-time.ts`):** `time` exists only together with `date` and only inside `day_part`, which is stored and follows the time (Morning until 12:00, Day until 18:00, Evening until 04:00). The record schema and "Upload from file" drop a time that breaks the rule and keep the part; agents get a refusal instead.
- **Turning an entry into another kind (`src/lib/turn-into.ts`, `src/server/turn-into.ts`):** the new record and the change of the old one are one transaction, refused as a conflict when the old one is newer on the server; `Undo` goes back the same way. A note, or an open task without spent time, is soft-deleted; an open task with spent time becomes `cancelled`; a completed one is not changed; a series ends the day before (today, when today has a mark or time); a habit is archived; an idea stays and points at the new record through `grown_kind` and `grown_id`, without a foreign key.
- **Idea of the day (`src/lib/ideas.ts`):** `Remember this?` is computed, not stored. It is chosen by a number made of the day and the `id` among the ideas older than 30 days as they were in the morning, so that every device shows the same one and an answer does not bring the next one before tomorrow.
- **Auto-carry-over (client-side on first open of a new day, `src/lib/autoshift.ts` / `src/data/use-autoshift.ts`):** open non-repeating past-dated tasks move to today, increment carry-over count, lose their `time` and keep their part of the day; those in "Now" move to "Any time". Seven or more days after the first planned date, the date is cleared and the task waits in Inbox, or in its project. Setting a date manually resets the first planned date.
- **Repeating tasks (`src/lib/repeat.ts`):** future occurrences are computed from `date` and `repeat` (`unit`, `every`, `weekdays`, `monthDay`, `until` or `count`), not materialized as copies. `repeatDone` and `repeatSkip` store completed/moved days. Missed occurrences stay on their own day and skip auto-carry-over; repeating tasks do not light future-day dots. Editing a series with past history closes the old task the day before (`until`, status `done`) and creates a new task: from the opened day for "This and future", and for a changed rule from today (or tomorrow if today already has a mark, skip, or time entry).
- **Habit plans (`src/lib/habits.ts`):** kind, direction, goal, unit and weekdays of a habit are its plan of today. When they change, the plan used until then goes to `past_plans` with the last day it was used (`until`), so past days keep what they had. Everything that reads a day of a habit goes through `habitPlanOn(habit, day)`.
- **Habit limits (`At most`):** `slip` is set when `value` exceeds `goal`. A past planned day without a record is kept; today stays open until the day ends.
- **Habit balance rule:** every habit counts toward the balance of its spheres unless `in_balance = false`. The form has no switch for it; the value `false` only remains on habits that were kept out earlier.
- **Links (`src/lib/links.ts`):** names derive locally without network calls. A project link given no name takes its host, an `obsidian://` link the note name without `.md`. A link written inside a text shows a short name (e.g. `github.com` → `GitHub`, an `obsidian://` link the note name).
- **Day notes vs. diary:** `day_logs` never enter `diary`. Photo of the day attaches via `diary.photo_id`. There is no Diary screen; old diary texts stay in the table, in "Download backup" / "Upload from file" and in the encrypted backups.

## 4. Data Layer and Client Sync

Implementation lives in `platform/src/data/` and `platform/src/server/records.ts`.

- **Reading:** `useCollection("<name>")` returns all records including soft-deleted rows (screens filter them). Server loaders prefetch via `loader` + `collectionQuery` so pages arrive populated.
- **Writing:** `const { save, remove } = useRecords("<name>")`. `save` creates or patches fields; `remove(id)` sets `deleted_at`. Server sets `created_at` and `updated_at`.
- **Optimistic conflict detection:** writes send the last-seen `updated_at`. If the server holds a newer row, the write is rejected, fresh data is shown, and a toast notifies the user.
- **Optimistic updates and rollback:** UI updates immediately; on server failure, changes roll back with a toast that names the record and offers `Try again`; error codes stay in server logs ([states](design-reference.md#loading-offline-and-failed-save)).
- **Refetching:** returning to the app refetches at most once every 15 seconds. Pull-to-refresh calls `refreshAll(queryClient)` on secondary screens with a list; on Today, Projects and Spheres, pull-down opens the summary and refreshes stale data.
- **Loading and offline read-only mode:** list screens open at once (their route loaders wait for records only on the server). `ListGate` shows grey rows or "Could not load"; when a refresh fails, shown records stay under the notice and writes are blocked. A failed query is not restarted by a mounting screen (`retryOnMount: false`): "Try again", pull-to-refresh, a route loader or returning to the app retry it.
- **Auth expiry:** HTTP `401` redirects to `/login` while preserving the requested path.
- **Strict validation:** every collection registers a `createInsertSchema(...).omit(serverFields).strict()` Zod schema in `platform/src/data/collections.ts`. Unknown or invalid fields return code `invalid`.
- **Adding a new table or field:** `src/db/schema.ts` → `bun run db:generate` → `src/data/collections.ts` (+ validation test) → update this spec's table list if a new table → check JSON export/import (`src/lib/snapshot.ts`, `src/server/snapshot.ts`, `snapshot-apply.ts`, `snapshot-values.ts`) and agent layer (`src/server/agent-*.ts`).

## 5. Portability and Backups

- **JSON export/import ("Download backup" / "Upload from file"):** handled by `platform/src/lib/snapshot.ts`, `platform/src/server/snapshot.ts`, `snapshot-apply.ts`, and `snapshot-values.ts`.
  - Exports schema version, timestamp, and all domain boxes (excluding session/OAuth secrets). Time entries remain grouped monthly as `timeLogs` in the JSON format for compatibility and expand back into `time_entries` rows on import; timer stretches travel in an optional `segments` field of the same record.
  - Files are version 2. A file of version 1 is converted while it is read: habits for giving something up become yes/no with a mark on every kept day, `amount` becomes `count` (`src/lib/habit-convert.ts`, the same rules as the migration `0015_convert_habits.sql`).
  - "Upload" previews record counts and performs a safe additive merge by `id` (newer `updated_at` wins). Settings are included in export but never overwritten by Upload or Erase.
  - Invalid `dayLogs` and `ideas` rows (bad day or time, empty text) are skipped safely during import.
- **Encrypted off-server backups (live):** when `S3_*` and `BACKUP_PASSPHRASE` are configured, `platform/prod/backup.ts` takes consistent `pg_dump` snapshots of schema `ursa` with exact per-table row counts, encrypts them in-process with AES-256-GCM (scrypt-derived key), uploads opaque `backups/ursa-<stamp>.enc` objects to an S3-compatible bucket (such as Cloudflare R2), and keeps the newest `BACKUP_KEEP` copies (default `14`). An optional read-only macOS local mirror (`platform/prod/backup-mirror.ts`, `backup-mirror-cli.ts`) copies encrypted `.enc` files to a local folder without needing the passphrase and keeps longer daily/monthly history; offline local `.enc` decryption is handled by `backup-cli.ts open`. Setup, CLI commands, and restore verification live in [guides/deploy.md](guides/deploy.md#7-backups).

## 6. Agent Access (MCP)

Ursa exposes a single OAuth-protected MCP endpoint at `https://<your-domain>/mcp` (`platform/src/server/mcp.ts`, `platform/src/server/oauth.ts`).

### 6.1 Connecting and disconnecting

1. Give the agent `https://<your-domain>/mcp` (exact URL shown in Settings → "Agents", the `/agents` screen).
2. Sign in with the app password in the browser, choose the access level, and click **Connect**.
3. Clients:
   - **Claude (web/app):** `claude.ai/customize/connectors` → Add → Custom → Web.
   - **Claude Code:** `claude mcp add --transport http ursa https://<your-domain>/mcp`, then `/mcp` → Authenticate.
   - **ChatGPT:** `chatgpt.com/plugins` → Add.
   - **Codex:** `codex mcp add ursa --url https://<your-domain>/mcp`, then `codex mcp login ursa`.
4. **Disconnect:** Settings → "Agents" → the agent → "Disconnect agent" → "Confirm disconnect — revoke now" (takes effect immediately; changing access level requires reconnecting). Coding agents developing Ursa itself must never be granted access to real data.

### 6.2 Access modes and tools

`"Read only"` is preselected on the consent page. Agents can archive and restore **tasks** (setting/clearing `deleted_at`) but can **never** erase anything permanently or archive projects/habits. Images are never returned.

| Tool | Mode | Purpose |
| --- | --- | --- |
| `get_day` | read / write | Tasks and habits for a day; a task has its `time` when it is set; a habit has `done`, its progress and goal, and `atMost` for a limit |
| `get_inbox` | read / write | Inbox and Someday |
| `search_tasks` | read / write | Search by words, period, and status (up to 100); `archived: true` queries archived tasks |
| `list_projects`, `get_project` | read / write | All projects, or one project in full |
| `list_spheres` | read / write | Spheres of life |
| `add_task` | read and write | Create a task; an optional `time` needs a date and chooses the part of the day |
| `set_task_done` | read and write | Mark a task done or reopen it |
| `move_task` | read and write | Move to another day, part of the day, time, project, or sphere; a part without a time clears the time |
| `mark_habit` | read and write | Mark a habit for a day |
| `archive_task` | read and write | Soft-delete (archive) a task |
| `restore_task` | read and write | Restore an archived task |

### 6.3 Configuration and security notes

- **Env vars:** `URSA_AUTH_SECRET` (≥ 32 chars) and `URSA_URL` (public `https://` origin; required in production, defaults to `http://localhost:3000` in dev).
- **OAuth stack:** Better Auth (`mcp()`, `cimd()`, `jwt()`). Clients register via CIMD with DCR fallback (max 20 registrations/hour/IP). Access tokens are 1-hour JWTs bound to `/mcp`; refresh tokens last 30 days and rotate on refresh. Only `authorize`, `token`, `revoke`, `register`, `jwks`, and `.well-known` are exposed.
- **Authorization:** single user authenticated via app password; a 1-hour Better Auth session opens only after verifying a regular app session. Every request checks consent revocation and intersects consent scope with token scope; write tools are registered only in read-and-write mode.
- **Auditing:** no per-action confirmation prompt and no UI change journal yet; server logs record agent name, tool name, and affected record ID.
- **Data boundary:** the agent tools do not read `ideas` yet (planned with the vault). `diary` is **not** exposed to agents until a read journal in Settings, key rotation, and a host security review (SSH, firewall) exist. Whatever an agent reads reaches that agent's provider. Automated encrypted off-server backups are live ([section 5](#5-portability-and-backups)).

## 7. Obsidian Vault Bridge

Vault-agnostic contract (planned implementation) for syncing Ursa data with an external Markdown notes vault without duplicating entries. Headings and folder placeholders below are conventions matched consistently by the bridge script or agent skill.

### 7.1 Two delivery mechanisms

1. **Mirrors:** rebuild an entire section from live app data on every run (idempotent; edits flow automatically).
2. **Appends:** deliver each `outbox` row once and mark `delivered_at`.

### 7.2 Sync rules

- **Open project tasks → project note `## Tasks (Ursa App mirror)` (mirror):**
  - First line: `*Updated by the bridge on synchronization. Mark tasks in the application.*`
  - Open tasks only: `- ▫️ Title (date)` (date only if assigned; Next step first). Completed/cancelled tasks move to the log; project habits are omitted.
- **Completed/cancelled tasks, milestones, and project notes → project note `## Log` (append):**
  - `- YYYY-MM-DD — ✅ Title` / `- YYYY-MM-DD — ✖️ Title` / `- YYYY-MM-DD — 🏔 Milestone: Title` / `- YYYY-MM-DD — 📝 note text` (multi-line notes nest subsequent lines).
  - Date is completion/creation day. If edited in the app, the bridge updates its own line matched by `outbox.text`; if undone, it removes the line. If the vault line was edited by hand, the bridge leaves it untouched and reports the conflict (vault takes precedence).
- **Daily plan and tasks → `<daily notes folder>/YYYY-MM-DD.md`, section `## Today's plan` (mirror):**
  - Under heading: `---`, then `*From Ursa App; mark tasks in the application.*`
  - All tasks dated that day (project tasks carry the project name): `- ▫️ Title`, `- ✅ Title`, `- ✖️ Title`, ordered morning → day → evening → any time.
  - Past days rebuild on retroactive changes. Missing daily notes are created from `<daily note template>` only for today and past days, never future dates.
- **Day notes:** synced as timed lines in the daily note's app section without touching user-written notes (see [product-spec.md](product-spec.md)).
- **Untouched by the bridge:** habits (deferred), the user's own `## Notes` section in daily notes, and all other vault content.

### 7.3 Note lookup and execution

- Projects store the **note name without folder** (e.g. `Sample Project`). The bridge locates it anywhere under `<projects folder>/` even if moved across status subfolders, matching the `obsidian://open?vault=<vault name>&file=…` link. If missing or empty, nothing is written and `outbox` rows wait.
- Runs either as an **AI agent skill** (during daily briefing or on request) or as a **scheduled local script**, reporting mirror counts, delivered appends, and unresolved project notes.

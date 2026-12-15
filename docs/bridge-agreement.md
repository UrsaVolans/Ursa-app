# Bridge Agreement — What Goes from the Application to the Notes Vault, and Where

> **Origin**
> Compiled from the [product specification](product-spec.md) (section 7).
>
> **Scope:** this vault-agnostic contract defines what the application writes to an external markdown notes vault and in what structure, regardless of the specific vault tool, folder layout, or bridge implementation (AI skill or scheduled script).

The headings and folder placeholders below are example conventions; a vault integration matches the configured headings and folders consistently.

## Two kinds of delivery

1. **Mirrors.** A whole section is rebuilt from the current application data on every synchronization. Running it again duplicates nothing, and an edit in the application reaches the vault by itself.
2. **Appends.** A line is appended once and never touched again. The application puts it in the outbox, and the bridge delivers it and marks it "delivered".

## Where and in what form

### 1. Open project tasks → the project note (mirror of "what is ahead")

- Section `## Tasks (Ursa App mirror)`.
- The first line under the heading: `*Updated by the bridge on synchronization. Mark tasks in the application.*`.
- Open tasks only: `- ▫️ Title (date)`. The date appears only if assigned; the "next step" comes first.
- Completed and cancelled tasks leave the mirror; they live in the log (item 2).
- Project habits are not mirrored.
- The mirror shows only what is ahead; completed work goes to the log, without duplicates.

### 2. Completed tasks, milestones and project notes → the project's `## Log` (append)

- Lines are appended to the end of `## Log`, by date:
  - completed task: `- YYYY-MM-DD — ✅ Title`
  - cancelled task: `- YYYY-MM-DD — ✖️ Title`
  - reached milestone: `- YYYY-MM-DD — 🏔 Milestone: Title`
  - note: `- YYYY-MM-DD — 📝 note text`; a multi-line note puts its first line after "📝" and the rest as a nested list
- The date is the day the task was completed or the note was written in the application.
- The project log is the complete history: steps and notes interleaved.
- **Corrections after delivery:** if a note is edited in the application, the bridge rewrites its own line; if a task's completion is undone, the line is removed. The bridge finds a line by the text it sent. If the line was changed by hand in the vault, the bridge leaves it alone and says so in its report. A change in the vault takes precedence.

### 3. One-off tasks and the day plan → the daily note (mirror)

- Note `<daily notes folder>/YYYY-MM-DD.md`, section `## Today's plan`. The heading stays stable so daily briefings and other vault workflows can find it.
- Under the heading: `---`, then `*From Ursa App; mark tasks in the application.*`.
- All tasks dated that day, one-off and project tasks alike (project tasks carry the project name after the title): `- ▫️ Title` · `- ✅ Title` · `- ✖️ Title`.
- Order follows the parts of the day: morning → day → evening → any time.
- The section holds all tasks of the day; a separate `## Notes` section holds everything that is not a task (see the [product specification](product-spec.md), section 7).
- No duplicate in the task log.
- Past days are rebuilt too when something is changed retroactively, so that events can be reconstructed.
- If there is no daily note for that day, the bridge creates one from `<daily note template>`, only for today and past days. Future daily notes are never created in advance.

### 4. What the bridge never touches

- Habits are not synced to the vault for now; they may be revisited later.
- The daily note's `## Notes` section holds only the user's own words; the bridge never writes there.
- Everything else in the project note and in the daily note stays as is; the bridge changes only its own sections.

## How the bridge finds a project note

- A project in the application has a vault-note field containing the **note name without a folder** (for example, `Sample Project`). Project notes may move between subfolders under `<projects folder>/` (for example, status folders), and the bridge locates a note by name anywhere under `<projects folder>/`.
- The same field produces the "Open in Obsidian" link button (`obsidian://open?vault=<vault name>&file=…`).
- If the field is empty or no note has that name, the bridge writes nothing and reports it. Records for that project wait in the outbox.

## When the bridge runs

- **Agent skill:** an AI agent runs a skill during a daily briefing or on request, ending with a short report: how many tasks are in the mirrors, how many notes were delivered, what was not found.
- **Scheduled script:** a local script runs periodically against the application API/database and the vault using the rules in this document.

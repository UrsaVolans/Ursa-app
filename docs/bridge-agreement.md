# Bridge Agreement — What Goes from the Application to the Notes Vault, and Where

> **Origin**
> Compiled from the decisions in the [product specification](product-spec.md) (section 7) and confirmed by the project owner on 2026-11-28.
>
> **Why one agreement:** this document is read by both bridge implementations — an AI agent at the cloud-sandbox stage and a script on the owner's computer at the server stage. Only the transport changes; the rules stay the same.

The section headings below are literal strings in the owner's Russian-language vault. The bridge must match them exactly, so they are kept in their original form with a gloss.

## Two kinds of delivery

1. **Mirrors.** A whole section is rebuilt from the current application data on every synchronization. Running it again duplicates nothing, and an edit in the application reaches the vault by itself.
2. **Appends.** A line is appended once and never touched again. The application puts it in the outbox, and the bridge delivers it and marks it "delivered".

## Where and in what form

### 1. Open project tasks → the project note (mirror of "what is ahead")

- Section `## Задачи (зеркало Ursa App)` ("Tasks (mirror of Ursa App)").
- The first line under the heading: `*Обновляет мостик при синхронизации. Отмечать — в приложении.*` ("Updated by the bridge on synchronization. Mark tasks in the application.").
- Open tasks only: `- ▫️ Title (date)`. The date appears only if assigned; the "next step" comes first.
- Completed and cancelled tasks leave the mirror; they live in the log (item 2).
- Project habits are not mirrored.
- Decision of 2026-11-28: the mirror shows only what is ahead; completed work goes to the log, without duplicates.

### 2. Completed tasks, milestones and project notes → the project's `## Лог` ("Log") (append)

- Lines are appended to the end of `## Лог`, by date:
  - completed task: `- YYYY-MM-DD — ✅ Title`
  - cancelled task: `- YYYY-MM-DD — ✖️ Title`
  - reached milestone: `- YYYY-MM-DD — 🏔 Этап: Title` ("Stage:"; renamed from "Веха" ("Milestone") in 2026-12-03, #96)
  - note: `- YYYY-MM-DD — 📝 note text`; a multi-line note puts its first line after "📝" and the rest as a nested list
- The date is the day the task was completed or the note was written in the application.
- The project log is the complete history: steps and notes interleaved. A lifetime view will later grow from it.
- **Corrections after delivery** (decision of 2026-11-28): if a note is edited in the application, the bridge rewrites its own line; if a task's completion is undone, the line is removed. The bridge finds a line by the text it sent. If the line was changed by hand in Obsidian, the bridge leaves it alone and says so in its report. A change in the vault takes precedence.

### 3. One-off tasks and the day plan → the daily note (mirror)

- Note `Calendar/Daily Notes/YYYY-MM-DD (daily).md`, section `## План на сегодня` ("Plan for today"). The heading does not change, so that daily briefings and other skills still find it.
- Under the heading: `---`, then `*Из Ursa App; отмечать — в приложении.*` ("From Ursa App; mark tasks in the application.").
- All tasks dated that day, one-off and project tasks alike (project tasks carry the project name after the title): `- ▫️ Title` · `- ✅ Title` · `- ✖️ Title`.
- Order follows the parts of the day: morning → day → evening → any time.
- Decision of 2026-11-28: the section stays and holds all tasks of the day; `## notes` holds everything that is not a task (see the [product specification](product-spec.md), section 7).
- No duplicate in the task log.
- Past days are rebuilt too when something is changed retroactively, so that events can be reconstructed.
- If there is no daily note for that day, the bridge creates one from the template `x/Templates/Template, Properties, Daily Note (Kit)`, only for today and past days. Future daily notes are never created in advance (decision of 2026-11-28).

### 4. What the bridge never touches

- Habits go nowhere for now; they are revisited later.
- The daily note's `## notes` section holds only the owner's own words; the bridge never writes there.
- Everything else in the project note and in the daily note stays as is; the bridge changes only its own sections.

## How the bridge finds a project note

- A project in the application has the field "Obsidian note": the **note name without a folder**, for example `▶️ YouTube`. Project notes move between folders under `Efforts/` (`On`, `Ongoing`, `Simmering`, …), and the bridge finds a note by name anywhere in `Efforts/`.
- The same field produces the "Open in Obsidian" link button (`obsidian://open?vault=<vault name>&file=…`).
- If the field is empty or no note has that name, the bridge writes nothing and reports it. Records for that project wait in the outbox.

## When the bridge runs

- **Cloud sandbox:** an AI agent runs a skill, on a daily briefing, on a compress command and on request. It ends with a short report: how many tasks are in the mirrors, how many notes were delivered, what was not found.
- **Server:** a scheduled script on the owner's computer. The rules are this document.

## Follow-up for the owner

When the previous task tool is dropped completely, update the vault's own instructions: the home of tasks is the application, and mirrors are named "Ursa App".

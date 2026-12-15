# Product Specification — Ursa App

> **About this document**
> A living document, updated as the product evolves. Decisions are stated as decisions; open items are listed in section 10.

## 1. Purpose and audience

**What should become easier.** Tracking tasks, projects and personal state, in a way that suits the author's way of working and connects to the extended notes kept in Obsidian:

- **Tasks.**
- **Projects:** progress across projects and the ability to switch between them without losing context or next steps.
- **State:** energy level and emotional state affect productivity, and notes make it possible to follow dynamics, triggers and blockers.

**Background.**

- A personal application in which everything is connected into one system: spheres of life → goals → tasks and habits → balance, and a diary with photos and mood.
- Existing commercial apps of this kind were rejected: they are paid, depend on a single vendor, and offer no agent access (MCP) or integrations.
- Lessons from an earlier tool: connecting was slow and unreliable, an extra skill had to be launched every time, and the diary did not synchronize with the notes vault.

## 2. Principles

**The application must not:**

- Have sub-tasks: they complicate the structure and hide part of the work.
- Create visual noise.
- Impose a complex priority system.

**What works well in comparable applications:**

- A light design and the ability to visualize projects with pictures.
- A division into spheres of life and projects.
- Easy task management: rescheduling, cancelling, assigning a sphere.
- Tasks and habits in one place, with separate views for each.
- Project notes.
- A timer on tasks and habits.
- Visualization of completed work: where time goes, which part of the day it is, what gets more or less attention, and whether the user moves toward goals or acts for the sake of acting. (The last point is rarely offered by existing apps and is worth exploring.)

## 3. Scenarios

**A typical day.**

1. In the morning the user opens the application and sees what must not be skipped today. Sometimes this happens later, after the first coffee.
2. The user estimates available energy and adjusts the plan for the flexible tasks.
3. While working, the user runs a timer to learn how long tasks really take and whether the estimate was right.
4. Habits are visible along the way; the aim is not to skip them, or at least to do a little. A habit that stays undone for a long time is removed as no longer relevant.
5. The user looks into projects to see progress, records thoughts and tasks that come up.
6. The balance wheel shows whether life is harmonious and, if not, which sphere lags and how much the user is willing to invest in it. In addition to ordinary statistics, each sector should have a baseline satisfaction or deficit value that can be revisited, so that the dynamics become visible.
7. In the evening unfinished tasks move to the next day automatically; after repeated postponement they move to "Someday".
8. Sometimes the user writes a few words about how the day went and what was memorable.

**Known requirement.** A task timer must not be forgotten while the user is in another application or in the physical world. Idea: a floating window, like a picture-in-picture video.

## 4. First version (MVP)

**Order of delivery.** Tasks first, because it is a to-do application, but they are closely tied to projects. State tracking comes after these two. Habits are wanted immediately; the timer can come later. Spheres come immediately; the balance wheel comes later, when enough data has accumulated.

**Ideas included in the first version.**

- **Task satisfaction scale.** A subjective rating of how performing a task felt, from "bad" (hard, with resistance) to "good" (easy and positive). It is a color or numeric scale with icons, with no text labels. Its purpose is to reveal patterns: tasks that regularly go badly point to a problem in the workflow. Analysis of problematic tasks comes later.
- **Project lifetime mode** — a view in which the time progress of a project is visible. Deferred to "Later".
- **Next step.** Tasks are shown in a project, and the user designates the next step, which immediately becomes first in the project's list. With a date assigned, it also appears in the list for that day.
- **Automatic carry-over** of unfinished tasks, without sub-lists.

**Scope of the first version.**

- Tasks: rescheduling, cancelling, sphere assignment; automatic carry-over to tomorrow; after a week of carry-overs the task moves to "Someday".
- Projects: several spheres, a picture, notes, the "next step" first in the list.
- Habits: a separate view and a combined list with tasks.
- Spheres: a flexible number.
- Export to the notes vault: project steps and notes go to the project note; one-off tasks and the day plan go to the daily note.
- Task satisfaction scale, from the first version.
- "Notes only" mode for a project: looks like a diary, a scrollable feed of cards with a date and text.
- Moving existing tasks from the previous tool is done manually at first, so that the mechanics can be tested.

## 5. Not in the first version → "Later"

The goal is to grow step by step toward a much richer application.

- Project lifetime mode.
- Progress ring: shows completion percentage, where 100% means the goal is closed. Deferred until it is decided how to count and recount when tasks are added.
- Weekly review. Deferred until a convenient design exists.
- Timer on tasks and habits (floating window).
- State tracking: energy and emotions, dynamics, triggers and blockers.
- Balance wheel with satisfaction and deficit per sector.
- "Toward goals or just busy" indicator.
- A goal-setting method (Harada) tied to goals, habits and tasks, based on projects rather than spheres.
- Habits in the notes vault and correlation with health data.
- Statistics of time and parts of the day.

## 6. Data and how the parts connect

- Several small modules connected dynamically: for example task data together with health data (taking a pill, a pet's medical record). Possibly one shared database, and eventually everything is unified.
- The number of spheres can change; the starting set is the eight spheres of the classic wheel of life, which can be renamed, and custom spheres can be added.
- A project may belong to several spheres; a task may belong to several spheres.
- Data safety: the diary must not leak.
- What to do when a sphere is removed or archived — what happens to its tasks, projects, habits and history — is an open question (section 10).

**Keeping data safe during migration.**

- The data model is, from the first day, the same as the one used by the server database.
- "Download everything" (JSON) and "Upload from file" buttons.
- Copies in the notes vault: project steps, notes, daily notes.
- Protection against writing an empty state over existing data on upload, plus automatic backups.

## 7. Connections with the outside world

- Tasks: when the application is ready, the previous task tool is dropped.
- Connection with the notes vault and with AI agents.
- **Links to Obsidian notes**, on both tasks and projects. The user pastes a ready-made `obsidian://` link, and the application displays it with the note's name, because note names are hard to remember.
- **Project notes** are written in the application and sent to the vault. They are appended to the project's log in the vault, with a date.
- **Daily note.** One section lists the day plan from Ursa App. The bridge marks completed tasks ✅ and leaves unfinished ones ▫️, without duplicating entries in the task log. All tasks of the day, including project tasks, go to the daily note's notes section; project tasks are also recorded in the project log. Other logs, links and non-task material stay in the vault.
- **Project mirror and log.** A small mirror lists only open tasks ("what is ahead"); completed work goes to the project's log, without duplicates.
- **Corrections after export.** If a line already written to the log needs a correction, the bridge edits its own line (rewrites a note, removes a mistakenly completed task) unless the line was changed by hand in the vault; in that case it leaves it and reports it.
- **Milestones** (formerly "stages", #96) are also recorded in the project log.
- **Missing daily note.** The bridge creates it from a template, only for today and past days, never for future days.

**Bridge: two transports, one agreement.**

- The agreement — what goes to the vault and in which form — is described once and does not change when the application moves.
- At the prototype stage the data lives in a cloud sandbox and an AI agent acts as the bridge: it reads the data and places it in the vault. On a server with its own database the bridge becomes a small script on the author's computer that fetches records and writes to the vault, without an agent and without tokens.

**What goes to the vault.** Completed project steps and project notes. Habits are decided later: the vault has no mechanics for them yet, but they may become part of health tracking, to show correlations with other health parameters. One-off tasks without a project and the day plan go to the daily note, so that events can be reconstructed when needed.

## 8. Success criterion

Two weeks of living without the previous task tool, with no desire to go back.

## 9. Decisions

- No paid-tier limitations.
- Icons are ready-made or generated; none are drawn by hand.
- Theme D ("Night Glass", smoked-crystal frosted glass over the night sky) is the sole active visual design; legacy opaque Themes A–C are retired, with a paired daytime light-glass theme planned later on the same semantic token layer (2026-12-15).
- Start with a basic version while leaving room to grow.
- Unfinished tasks move to tomorrow automatically in the evening; after a week of postponements they move to "Someday" on their own, because a weekly review and planning happens anyway.

## 10. Open questions

- Balance wheel: baseline satisfaction and deficit of sectors next to ordinary statistics.
- How to show whether the user moves toward goals or acts for the sake of acting.
- What the application counts as a "good day": the amount done, or evenness across spheres.
- Complete move away from the previous task tool: after testing.
- Where the application will finally live after testing (own domain, hosting). Resolved later by the server migration (see [tech-plan.md](tech-plan.md), section 6).
- What happens when a sphere is removed or archived: its tasks, projects, habits and history.

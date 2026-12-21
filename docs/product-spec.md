# Product Specification — Ursa App

> **About this document**
> A living document describing the current product and planned roadmap. Decisions are stated as decisions; open items are listed in section 9. Retired concepts and early prototype history live in [archive/retired-specs.md](archive/retired-specs.md).

## 1. Purpose and audience

**What should become easier.** Tracking tasks, projects, personal state, and everyday life logistics in one calm, unified system suited to the author's way of working and connected to extended notes in Obsidian and AI agents via MCP:

- **Tasks & Habits:** calm daily execution without clutter or guilt.
- **Projects:** clear progress across goals and effortless switching without losing context or next steps.
- **State:** energy level, mood, and daily moments alongside work so patterns, triggers, and blockers become visible.
- **Life modules:** focused, lightweight helpers (ideas, events & trips, shopping, subscriptions, health, pets, breathing) that stay quiet in Menu and surface on Today only when relevant.

**Background.**

- A personal application connecting everything into one system: spheres of life → projects → tasks and habits → balance, daily state, and life modules.
- Commercial apps were rejected because of subscriptions, vendor lock-in, and lack of direct AI agent access (MCP) and Obsidian vault sync.

## 2. Principles

**The application must not:**

- Have sub-tasks: they complicate the structure and hide part of the work.
- Create visual noise or nested card-in-card clutter.
- Impose a complex priority system.
- Use stressful gamification, harsh percentages, or red guilt indicators for missed habits or quiet spheres.

**What defines Ursa:**

- Calm, airy starry-glass visual atmosphere ("Night Glass").
- Clear three-horizon core (**Today → Projects → Spheres**) plus a modular **Menu**.
- **Core + Light Modules architecture:** specialized life modules store their own structured data in Menu without duplicating the task/habit engine; when something is due (a trip prep task, a subscription renewal, a pet treatment, a medication), it surfaces gently on Today.
- ADHD-friendly daily execution: "Now and Later" focus mode, single "Next step" per project, automatic carry-over to tomorrow and to "Someday" after 7 days, and a 04:00 day boundary.
- AI-assisted data entry via MCP (agents can populate trips from emails, update subscriptions, paste shopping lists, or review tasks).
- Honest visualization of completed work: where time goes, when work happened, sphere rhythm, and whether effort moves toward goals or stays in routine.

## 3. Core Architecture & Scenarios

### 3.1 The 3 Horizons + Menu

1. **Today** — daily execution and daily pulse:
   - Tasks, habits, and day notes in one calm list with filters (`All / Tasks / Habits / Notes`).
   - The Notes tile in Menu opens all day notes grouped by date, newest first. Tap a note to open its editor.
   - Five view/grouping modes: **Parts of day**, **Spheres**, **Projects**, **Now and Later**, and **Timeline** (chronological constellation thread placing completed tasks, day notes, and habits in real time order around a glowing "Now" marker).
   - **Day state:** lightweight daily mood/energy check-in and **Photo of the day** directly inside Today (replacing the retired standalone Diary).
   - **Calendar (`Week | Month`):** month grid plus a **Week overview** of 7 scrollable day cards showing upcoming events, scheduled tasks, and daily load.
   - **Inbox & Someday:** quick triage sheet for unsorted tasks (no sphere/project) and undated tasks (Someday).
   - **Timer** on tasks with a floating pill (progress ring, elapsed time, pause/resume, quick-complete).
2. **Projects** — goal execution across years:
   - Projects organized by year, spanning one or more spheres, with covers, vision, deadlines, **Next step**, tasks, habits, **Milestones** ("Stages", independent of tasks), links (`obsidian://` and web), and a chronological **Notes + Photo** feed.
   - Pull-down dashboard contrasting time spent **toward goals vs routine**, upcoming deadlines, projects awaiting a Next step, and annual summaries.
3. **Spheres** — life balance and long-term perspective:
   - Flexible set of life spheres (starting from the 8 classic wheel-of-life spheres) with vision, activity history, and projects by year.
   - Pull-down balance view with three separate, non-judgmental layers: time/activity shares, weekly rhythm, and 0–10 personal feeling (planned, #155) — visualized via the Ursa constellation (Stars; the balance wheel was removed in #503).
4. **Menu** — life modules & cross-cutting utilities:
   - **Active now:** **Habits** (full habit manager & archive), **Inbox** (quick access), plus a planned **Global Search** across tasks, projects, notes, and modules.
   - **Mind & Time:**
     - **Idea catcher** — non-actionable sparks (project ideas, gifts, creative ideas, places to try) kept cleanly separate from task Inbox, with a one-tap **"Promote to Task / Project"** action when an idea matures.
     - **Events & Trips** — one unified chronological feed of upcoming events and trips that moves automatically to a **Past / Archive** memory folder once completed:
       - Supports **one-off** events/trips and **yearly recurring** events (birthdays, anniversaries). A recurring event is one persistent card containing yearly editions so past gifts, venues, and notes stay together across years.
       - Events stay lightweight (date, place, prep tasks that stop auto-carrying on the event day, notes).
       - Trips support optional modular blocks without forcing empty forms: **Logistics** (flights, trains, hotels, tickets — ideal for AI/MCP import from email), **Packing & Prep checklists** (with reusable templates), **Places & Tips** (with external map links rather than a heavy built-in map engine), **Notes & Photos**, upcoming weather preview shortly before departure, and a quiet **one-line weather memory** once the trip has passed.
   - **Money & Stuff:**
     - **Shopping** — one module with two lightweight tabs: **`Buy now`** (fast store-grouped shopping checklist with Markdown paste from AI chats) and **`Wishlist`** (slow-burning wants by category — home, stationery, clothes, craft, books, courses, joy — with optional link/price/note and a one-tap **"→ Buy now"** action).
     - **Subscriptions** — compact monitor for recurring digital services and trials: monthly average total, list sorted by next renewal date, `Trial` badge, and a gentle reminder surfacing on Today a few days before renewal so unwanted charges never slip through.
   - **Care & Calm:**
     - **Medicine** — personal health log alongside tasks and habits (medications, doctor visits, symptoms, measurements).
     - **Pets** — pet profiles, vet visits, vaccinations, recurring treatments (surfacing on Today when due), and care notes.
     - **Breathing** — instant 1-tap interactive calm breathing utility (e.g. box breathing / 4-7-8) set over the night sky, optionally logging a linked mindfulness habit.

### 3.2 Cross-cutting workflows

- **A typical day:** open Today → gauge energy and adjust flexible tasks → use "Now and Later" or Parts of day and run the timer → mark habits along the way → jot day notes or attach a photo of the day → switch to Timeline in the evening to see the flow of the day → unfinished tasks auto-carry to tomorrow at 04:00 (and move to "Someday" after 7 carry-overs).
- **Weekly Review (planned):** a calm 3-step guided flow connecting all three horizons — triage Inbox/carried-over tasks → check active projects missing a Next step → glance at the week load and sphere balance/feelings.
- **Global Search (planned):** fast search across tasks, projects, project notes, day notes, habits, and Menu modules.

## 4. Roadmap ("Later" & In Progress)

Core screens (Today, Projects, Spheres, Habits, Menu shell, Settings, MCP, PostgreSQL storage) are live in production. Planned additions and refinements live in GitHub Issues under the **After migration** milestone:

- **Visual refresh (Night Glass):** sole Night Glass theme (#441), refined Today/Habits/Spheres/Menu screens (#442–#445, #461, #463), pull-down dashboards (#465), Photo of the day on Today (#467), expanded sphere/habit color palette (#95).
- **Today & Planning enhancements:** Timeline mode, Day mood/energy check-in, Week overview in Calendar (`Week | Month`), Weekly Review flow, Global Search, Task satisfaction rating (#7), Project lifetime mode & optional retrospective (#127).
- **Menu modules:** Shopping (`Buy now` + `Wishlist`, #72), Events & Trips (unified upcoming feed + archive + yearly recurrence, #83), Subscriptions, Idea catcher, Medicine (#107), Pets, Breathing.
- **Integrations & analytics:** Vault bridge local sync (#8), cross-links between items (#108), "Toward goals vs busywork" analysis, Harada goal-setting method, health-habit correlations, off-server encrypted backups (#266), limited family access (#109), paired daytime Light Glass theme, desktop multi-column layout.

## 5. Data and how the parts connect

- One PostgreSQL database (`ursa` schema) where modular tables connect cleanly to the core records (tasks, habits, projects, spheres, calendar dates).
- The number of spheres is flexible; starting set is the classic 8 spheres of the wheel of life, freely editable.
- A project or task may belong to multiple spheres.
- Data safety: personal entries and state records stay private; JSON **"Download everything"** and **"Upload from file"** merge safely without overwriting existing data; automatic off-server encrypted backups are planned (#266).

## 6. Connections with the outside world

- **AI agents (MCP):** OAuth sign-in with "read only" and "read and write" modes (no deletion); see [mcp.md](mcp.md).
- **Obsidian notes vault:**
  - `obsidian://` links on tasks, projects, notes, and visions render as the note's title.
  - Project notes and completed project steps/milestones sync to the project note's log; open project tasks appear in a small mirror section.
  - One-off tasks, day notes, and the daily plan sync to the daily note without duplicating entries.
  - Bridge contract is defined in [bridge-agreement.md](bridge-agreement.md) and runs as a small local script against the server database.

## 7. Success criterion

Two weeks of living without the previous task tool, with no desire to go back.

## 8. Decisions

- No paid-tier limitations.
- Icons are ready-made or generated (Lucide / matched SVG paths); none are drawn by hand.
- Visual design: two paired Wave 1 themes (2026-12-21, #532): **Frosted Light** ("Quiet Air", the default — light northern mist glass with Window Light, Pearl Edge and an optional Cloud Shadow drift) and **Celestial Atlas** (opaque ink-navy chart paper, brass gold, serif titles). Settings switches between them; stored legacy values (A–D) resolve to Frosted Light (owner decision of 2026-12-21; replaces the sole Night Glass theme of 2026-12-15).
- Standalone Diary is retired (2026-12-15); Photo of the day and Day mood/energy live in Today, while event/trip memories live in Events & Trips.
- Unfinished tasks move to tomorrow automatically after 04:00; after 7 carry-overs they move to "Someday" automatically.
- Penpot is discontinued (2026-12-16); specifications in `docs/`, `/design`, and 390 px screenshots are the authoritative design reference.

## 9. Open questions

- Balance wheel: baseline satisfaction and deficit per sector alongside activity statistics.
- What counts as a "good day": volume completed vs evenness across spheres.
- What happens when a sphere is removed or archived: its tasks, projects, habits, and history.
- Progress ring on projects: how to compute completion percentage cleanly when tasks are added mid-project.

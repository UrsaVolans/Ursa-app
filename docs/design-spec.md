# Design Specification — Ursa App

> **About this document**
> It follows the [product specification](product-spec.md): the general picture first, details second. Every screen state is specified here so implementation stays consistent across screens. Dates in parentheses are decision dates, and `#N` refers to an issue. Retired concepts (legacy Themes A–C, standalone Diary, and prototype notes) live in [archive/retired-specs.md](archive/retired-specs.md).

## 1. Feel and principles

- **Feel on opening:** airy, calm, minimalist, harmonious.
- **Visual direction:** two paired Wave 1 themes (2026-12-21, #532): **Frosted Light** ("Quiet Air", the default — light northern mist glass with Window Light, Pearl Edge and an optional Cloud Shadow drift) and **Celestial Atlas** (opaque ink-navy chart paper, brass gold, serif titles). Settings switches between them; stored legacy values (A–D) resolve to Frosted Light. Theme D ("Night Glass", 2026-12-15) and the legacy Themes A–C are retired. Daytime appearances are planned for Wave 1.5.
- **Unwanted:** visual noise, nested card-in-card borders ("Russian-doll" framing), sub-tasks (they hide part of the work), a complex priority system, and stressful gamified percentages or red guilt indicators.
- **Transparency:** the application uses layered frosted glass with calibrated light-on-dark inks and a 5-tier elevation hierarchy; see [design-system.md](design-system.md).

## 2. Screen map

- **Bottom bar (4 tabs):** **Today**, **Projects**, **Spheres**, **Menu** (a section expands with a soft animation and reveals its name when selected).
- **Core + Light Modules architecture (2026-12-16):**
  - The three primary tabs form one coherent horizon family: **Today** (daily execution & pulse) → **Projects** (goals & trajectory) → **Spheres** (life balance & perspective).
  - **Menu** houses specialized life modules (`Idea catcher`, `Events & Trips`, `Shopping`, `Subscriptions`, `Medicine`, `Pets`, `Breathing`) plus full **Habits** management and quick **Inbox** access. Modules store their own domain data in Menu without duplicating the task/habit engine, surfacing gently on Today only when relevant on that day.
- **Top bar of Today:** the filter `All / Tasks / Habits / Notes` in a row with the Inbox button; above it sit the day strip (opening the `Week | Month` calendar), the month label, settings, and the grouping switch.
- **Global Search (planned, 2026-12-16):** a quiet search entry point in the Menu (or Today) header searching across tasks, projects, project notes, day notes, habits, and Menu modules.
- **Project:** a switch between "data" mode and "notes only" mode. A "lifetime" mode is deferred.
- **Large screens** (a desktop browser): for now a centered phone-width column floating over the full-viewport sky. A dedicated multi-column layout comes later.

### 2.1 Inbox and Someday

- **Inbox:** actionable tasks without a sphere and without a project. **Someday:** tasks without a date. Both are shown as **one list** (#123) with a sort button (by date, sphere, project, latest added first [default], first added; remembered). "Add" here creates an undated task.
- Non-actionable sparks (future project ideas, gift ideas, places to try) belong in **Idea catcher** (Menu) rather than Inbox, keeping Inbox strictly actionable.
- A task with neither project nor date appears in both views; adding a date leaves Someday, adding a sphere or project leaves Inbox. A dated task with no sphere appears in both Inbox and Today.
- "Add task" sits at the top of the Inbox sheet. The Inbox icon has no counter badge: paler when empty, brighter when non-empty. Two round buttons (box and calendar) switch modes inside the sheet.
- The file-import confirmation button reads "Upload", not "Merge".

### 2.2 Quick entry

No large global `+` button. Adding happens inside a part-of-day block (defaulting to that part of the day) through the `Task / Habit / Note` switch. The task creation header includes an Inbox button to send a task straight to Inbox without assigning a sphere or project.

### 2.3 First run

Offers the eight classic wheel-of-life spheres (family and friends, partner, career, finances, health, home, leisure and creativity, personal growth), with renaming and custom sphere creation.

## 3. Today

### 3.1 Parts of the day and view modes

- Default grouping: **Morning / Day / Evening / Any time**, each block with a counter and its own `+`.
- A grouping switch sits next to the settings gear (a round icon button opening a menu of modes with icons). The icon for parts of the day is a sunset over the horizon.
- **Five modes (updated 2026-12-16):**
  1. **Parts of the day** (default every morning)
  2. **By spheres**
  3. **By projects**
  4. **Now and Later** (ADHD-friendly focus mode)
  5. **Timeline** (chronological constellation flow)
- **Now and Later:** the user drags 1–3 tasks to "Now" to focus on them (no hard limit in code); "Later" is muted and holds remaining and completed tasks (#126). The hint inside "Now" is plain text without a plate. In Theme D, "Now" may sit in a single subtle glass container while "Later" remains flat rows with hairline dividers. Unfinished tasks in "Now" move the next day to "Any time".
- **Timeline mode (2026-12-16):** a quiet, compressed vertical chronological thread along a thin luminous line (never a rigid empty 24-hour calendar grid):
  - Small subtle star markers anchor **Morning · Day · Evening** transitions without heavy section headers.
  - A slightly brighter glowing star marks the **present moment ("Now")** on the line.
  - **Above "Now" (already happened):** completed tasks placed at their completion timestamp (`doneAt`) interleaved with **Day notes** at their recorded time (`time`) — showing the natural flow of the day (e.g. a walk, a spontaneous note, then lunch). Completed yes/no habits appear as quiet colored markers at completion time; multi-step count/quantity habits appear once when their goal is reached (or at the latest mark) rather than repeating every tap.
  - **Below "Now" (ahead today):** remaining open tasks and uncompleted habits sit quietly under upcoming Day/Evening star anchors; open tasks in `Any time` rest in a soft block beneath the timeline.
  - Viewing a past day in Timeline mode renders a calm chronological story of that day automatically.
- **Memory of the mode:** every day starts in Parts of the day; switching modes during the day persists until the next day.
- **Multi-sphere tasks:** in by-sphere mode, shown under the primary sphere with colored dots for additional spheres.
- **"No sphere" / "No project"** groups remain visible at the bottom even when empty so dragging into a sphere assigns it. Dragging between spheres replaces the sphere; adding a second sphere is done in the sheet.
- **Empty spheres and projects** remain visible (muted) in groupings.
- **Day boundary at 04:00:** actions before 04:00 count as the previous day; automatic carry-over runs after 04:00.

### 3.2 Task row

- A round checkbox on the left (21 px for tasks and dashed placeholders, 24 px in first run), a title, and a time. Completed tasks fade with a soft check mark and struck-through title while keeping spent time visible (see 6.4).
- **Surface:** borderless rows on the single glass panel separated by hairline dividers aligned with row text (no nested card borders).
- **Dragging:** long press grabs the row without handle icons or dashed placeholders; the dragged row lifts into denser frosted glass (`--pop-sh`) and glides smoothly on drop.
- **Task note:** sits quietly inline beneath the task title (aligned with text, with a subtle pin/note cue) rather than as a separate card.
- **Active timer indicator and floating pill:** while running, the task row shows only a compact pulsing dot and elapsed time; pause/resume, progress ring, and quick-complete (`✓`) live in the floating timer pill above the bottom bar.
- **"…" menu:** icons for rescheduling to tomorrow and deleting; date controls read in words ("with a date", "tomorrow", "no date").
- **Spent time:** adjusted via `−15m / +15m` or manual tap in the task sheet.
- **Task sheet (#90):** spheres collapse to selected + 3 most recent + `more…`; "When" uses one row of icons with the selected label; a "Project" pill assigns a project (#56).
- **Repeats (#84):** daily / weekly / monthly / yearly rules, end conditions, `⟳` indicator, edits apply to future occurrences only. Skipped occurrences fade without strikethrough and are excluded from auto-carry-over.
- **No day total under the list (#505):** time spent for the day, with its per-sphere breakdown and out-of-list time as "Other", is shown only in the day-summary pull-down ("Time spent today"), so it is not repeated at the bottom of Today.
- When viewing a day other than today, a `↶ Today` button appears at the top.

### 3.3 Day strip and Calendar (`Week | Month`)

- **Day strip:** day circles with dynamic traveling underline and soft selection pulse; `↶ Today` returns to today.
- **Photo of the day & dots:** circles display the photo of the day (under a dark veil) and a subtle dot for future days with tasks/events (#67). Any photo badge sits cleanly at the outer bottom-right corner without overlapping the day number. Mood is not drawn on strip circles ("too many dots").
- **Calendar (`Week | Month`, updated 2026-12-16):** opens from the calendar icon or month label (#110; main screen slides right, calendar slides in). A quiet segmented switch at the top toggles between:
  - **Month view:** vertical feed of Monday-first months sharing the same `DayCircle` component as the strip.
  - **Week overview (planned):** a vertically scrollable list of **7 compact glass day cards** (Mon–Sun, with previous/next week controls) showing each day's scheduled events/trips, tasks, and quiet daily load at a glance so the user can balance a week across multiple visible days at once. Tapping a day card opens that day on Today.

### 3.4 Day notes, photo of the day, and day state (#48, updated 2026-12-16)

- **Day notes & Photo of the day (#467):** short timestamped notes and a single **photo of the day** entered via `+` → `Note` (text, photo, or both). The photo of the day also has a one-tap quick slot in the Today pull-down (and on re-tapping the selected day circle), renders inside that day's circle in the strip and calendar, and appears quietly in the "Day notes" block on Today.
- **Day state (mood & energy, updated 2026-12-16):** with standalone Diary retired, lightweight daily state tracking (mood / energy check-in) moves directly into **Today** (e.g. inside Day notes or the Today pull-down) so personal state stays effortless to record daily without leaving Today. Exact visual presentation is open for design exploration.

### 3.5 Pull-down dashboards and sheets

- **Sheets:** draggable vertically; pulling all the way down closes them.
- **Today landscape, Frosted Light (#555, studies 223–224):** one static scene hung on a single waterline (`--art-horizon`): twilight sky with four-point sparks, warm dawn on the right, a treeline on the shore, the lake below it and umbel stems in front. The panel uses a lighter blur on Today so the stems read as soft shapes behind the glass; day-summary tiles use smoky glass so light text stays readable over the dawn. Celestial Atlas is unchanged.
- **Today pull-down:** pulling the Today panel down reveals the Day-horizon summary directly over the sky in frosted glass, sized to fit cleanly without inner scrolling. Time by sphere uses hours and minutes (never percentages), and the 7-day pulse shares the circular orb language (#463). Current implementation evaluates structured tiles vs a calm editorial layout via `src/lib/variants.ts` (#465), and visual refinements remain open during design exploration.
- **Pull-to-refresh:** system-like icon pull refreshes the current section (everywhere except Today, where pull-down opens the day summary while data refreshes automatically).
- **Bottom bar:** bright crystal frosted glass elevated above the main panel with a crisp `1 px` specular rim and shadow (#54).

## 4. Projects

### 4.1 List

- Large full-width cards with an optional two-column compact grid switch. The year strip sits above the list.
- **Card:** rounded card (`24 px`, height `152 px`); top right shows the custom icon circle (`46 px`) and deadline ring (`46 px`, `5 px` stroke, days remaining inside); bottom left shows project title and sphere; bottom right shows counters (`time · tasks done · habits`).
- **Without a cover:** soft pastel gradient derived from the sphere color; with a cover photo: legible white text with subtle veil/shadow and frosted glass icon badges.
- **Statuses:** active, frozen `❄`, completed `✓`, cancelled `⊘`, closed (half-filled circle, #76 — unfinished without calling it "failed"; hides deadline). Inactive projects live in collapsed sections below active projects.
- **Year strip:** five years with the active year centered, traveling underline, and exact-by-day year progress bar beneath the months.
- **Project settings sheet:** icon picker, title, vision, cover photo (upload/remove icons without pills), year dropdown, deadline toggle + date, spheres, Obsidian note link, web links, delete, and status row (icon + word, no pills).
- **Projects pull-down dashboard (#465):** reveals the Year / 7–30 day horizon over the sky in frosted glass, answering four calm questions without percentages or guilt:
  1. **Toward goals vs routine** (`7 d / 30 d` switch): project time vs non-project routine time;
  2. **Nearest deadline & milestone motion**;
  3. **Awaiting attention:** gentle cue for active projects missing a Next step or quiet for >14 days;
  4. **Selected-year summary** (doubles as a calm annual review for past years).
  Visual presentation is currently explored across structured vs calm variants (`src/lib/variants.ts`) and open to design refinement.

### 4.2 Project screen

- Opens as a detail page with a back button.
- **Layout:** cover photo with icon circle at top left; title (`text-h2`), sphere, status, and remaining-days label directly beneath.
- **Status buttons:** tap to color and toggle directly without confirmation dialogs; tapping again returns to active.
- **Vision:** `+ Add vision` plain muted line.
- **Next step:** single top slot above tasks; assign via long-press drag or `"Make next step"` in `…`; completing it empties the slot with plain hint `"Choose the next step"`.
- **Tasks & Habits:** custom drag order separated into `With date` and `Someday`, plus a `Habits` block for project-linked habits.
- **Milestones ("Stages", #96):** independent goal checkpoints (not tied to tasks — no sub-tasks).
- **Notes feed (`Data / Notes` switch):** chronological cards with date, text, and up to one photo; `obsidian://` links render by note name.

## 5. Spheres

- **List:** sphere icon, sphere title, period totals (`time · done tasks · habits`), and a quiet right chevron (`›`). Reorder by long press. No percentage progress rings, overall balance score, or priority filters.
  - Wave 1 themes (#543): in **Celestial Atlas** the icon sits in an engraved relief seal (corners `10 10 10 3`, sphere-colour rim), names use the serif display font, and full-width hairlines divide the rows. In **Frosted Light** the icon has no box: it glows inside a soft mist halo of the sphere colour, and dividers fade at the ends.
- **Sphere screen (#5):** colored halo, glowing icon, title, `‹ ›` arrows to neighboring spheres, "what it includes", vision, activity chart (`Week / Month / Year` with circular heat map #463), and the sphere's projects by year.
- **Active day of a sphere:** a completed task or marked habit in the sphere plus at least 15 minutes invested (#5).

### 5.1 Balance of spheres (#101, #150–#156)

Three separate layers never collapsed into a single score:

1. **Where did the time go?** Time/activity shares (breakdown on tap; untagged tasks form a quiet "No sphere" slice excluded from Stars).
2. **Is it enough?** Weekly/monthly rhythm: active days against an optional target ("N days a week").
3. **How do I feel in it?** Optional 0–10 personal feeling rating with history (planned, #155).

Rules: computed from task/habit `sphereIds`; habits include a `"Count toward balance"` toggle (default yes for build, no for quit); multi-sphere tasks split shares equally and count toward rhythm in both; calendar weeks start Monday with 04:00 rollover; tone stays gentle (no red, `"3 of 5"` instead of percentages, `"last time N days ago"` when no rhythm is set).

- **Spheres sky navigator & unified resting horizon:** compact period row (`‹ 14–20 Dec ›`, `Week / Month` switch; no time pill, #507) and `4 px` multi-color hairline bar weighted by the balance share — time plus completed tasks and marked habits, the same as Stars (#507) — sit directly in the sky header so Today, Projects, and Spheres share the exact same closed-panel height.
- **Stars pull-down (#444, #503):** frosted-glass pull-down over the sky showing only **Stars** (the balance wheel and its switch were removed in #503). It renders an open Ursa-inspired celestial constellation (pearl-white cores, feathered pastel halos, delicate filaments, quiet center cluster for untouched spheres, weightless `ease-out-quint` motion disabled under `prefers-reduced-motion: reduce`), paired with two gentle insight tiles (brightest and quietest sphere, non-judgmental copy).
  - Wave 1 themes (#543, study 222): the geometry and data are shared; only the drawing differs. **Celestial Atlas** is an engraved star chart: a crisp brass outer ring with 36 ornamental ticks, one faint inner ring, one ray per sphere, straight thin filaments and crisp four-point stars. **Frosted Light** is a light veil: no rings, rays or ticks (the coloured direction dots stay), smooth filaments through the same stars and a wide soft light along them, drawn with translucent strokes. The silhouette stays open in both: no fill.
  - A picked star gets a thin neutral ring. Warm light is reserved for the 0–10 feeling rating (#155) and is not used until ratings exist.

## 6. Other screens and modules

### 6.1 Habits

- **Types:** `yes/no` · `time` · `count` · `quantity`. **Direction:** `build` / `quit`.
- **Editor sheet (#461):** aligns with the decluttered task sheet — `Done` and `…` (Archive/Delete) in header, circular color orb beside title opening a 10-color tray, single-row 4-option segmented controls for tracking type and part of day, 2-column Goal & Step grid, live weekdays rhythm summary, collapsed sphere picker, and Project / `"Count toward balance"` beneath a hairline divider.
- **All Habits screen (#461):** single `+` button in the sky header; active habits list with colored orb, plan text, quiet streak pill, and right chevron `›`, followed by a collapsible `Archive (N)` section.
- **On Today (#443):** borderless row with colored glowing 22 px circular icon (no card border), a single weekly progress bar under the row (today highlighted; the separate segmented daily bar was removed in #515), compact paired `− | +` stepper pill for count/quantity habits, `tabular-nums` counter, and long-tap manual input.
- **Habit page & unified circular heat maps (#463):** glowing orb header over the sky, compact 3-column frosted metrics strip (Streak + best · Week · Month), and **Week / Month / Year** heat maps sharing one circular orb language (7 day orbs with SVG progress rings, circular calendar grid, and `~9 px` starry micro-orb year matrix).

### 6.2 Menu & Life Modules (#332, #445, updated 2026-12-16)

- **Menu canvas:** tiles float directly over the starry night sky with **no outer `[data-slot="panel"]` glass sheet** (avoiding glass-on-glass stacking). Active sections use crisp white-frost tiles; upcoming (`soon`) placeholders use quieter recessed translucent glass (`white 5%`, thin dashed border `white 16%`, no shadow).
- **Header:** section title `Menu` plus a reserved slot for **Global Search** (planned).
- **Grouped module catalog (2026-12-16):**

| Group | Module | Status | Core behavior |
| --- | --- | --- | --- |
| **Active** | **Habits** | Live | Opens All Habits (`/habits`) |
| | **Inbox** | Live | Opens Inbox & Someday triage sheet |
| **Mind & Time** | **Idea catcher** | Planned (`soon`) | Captures non-actionable sparks (projects, gifts, ideas, places) separately from task Inbox, with 1-tap **"Promote to Task / Project"** |
| | **Events & Trips** | Planned (`soon`, #83) | Unified chronological **Upcoming** feed → automatic **Past / Archive** memory folder once passed. Supports one-off items and **yearly recurring** events (one persistent card with per-year history of gifts, places, and notes). Trips add optional modular blocks: **Logistics** (flights/trains/hotels/tickets — AI/MCP-populated), **Packing & Prep** (reusable checklist templates + prep tasks that stop auto-carrying on the event day), **Places & Tips** (external map links), **Notes & Photos**, short-range weather preview, and a quiet **1-line post-trip weather memory** |
| **Money & Stuff** | **Shopping** | Planned (`soon`, #72) | Two lightweight tabs: **`Buy now`** (fast store-grouped checklist + Markdown list paste) and **`Wishlist`** (categorized slow wants with optional link/price/note and 1-tap **"→ Buy now"**) |
| | **Subscriptions** | Planned (`soon`) | Recurring service payment monitor: monthly average total, list sorted by next renewal date, `Trial` badge, and gentle pre-renewal reminder surfacing on Today |
| **Care & Calm** | **Medicine** | Planned (`soon`, #107) | Personal health log (medications, doctor visits, symptoms, measurements) with due items surfacing on Today |
| | **Pets** | Planned (`soon`) | Pet profiles, vet visits, vaccinations, and recurring care treatments surfacing on Today when due |
| | **Breathing** | Planned (`soon`) | Instant 1-tap interactive calm breathing utility (e.g. 4-7-8 / box breathing) over the night sky, optionally ticking a linked habit |

### 6.3 Weekly Review, Settings, and Task Rating

- **Weekly Review (planned, 2026-12-16):** a lightweight 3-step guided sheet tying the three horizons together — (1) triage Inbox and carried-over tasks, (2) review active projects missing a Next step, (3) glance at the upcoming week load and sphere balance/feelings.
- **Settings sheet:** rating visibility toggle, experimental layout variant toggles (while testing), JSON Download / Upload, and Agent access (MCP). Theme switcher: Frosted Light / Celestial Atlas, plus a per-device Cloud shadow toggle (#532).
- **Task rating (#7):** optional subjective 0–100 rating (5 quiet steps, monochrome or non-competing with sphere colors) shown quietly beside spent time on completed tasks only.

## 7. Text and voice

- Warm, calm, non-judgmental voice (e.g. *"The day is closed, you can breathe out 🌿"*).
- No nagging prompts when a habit is missed or a sphere is quiet; the user always decides.

## 8. Visual language

- **Font and type scale:** Manrope (`44 / 24 / 18 / 16 / 16 input / 14 / 13 / 12 / 11 px`; see [design-system.md](design-system.md)). **Corners:** cards `24 px`, panels and sheets `28 px`. **Weights:** bold headings (`700`, `-0.015em` tracking), medium row titles (`500`), light display totals (`300`).
- **Theme:** two paired Wave 1 themes (2026-12-21, #532): **Frosted Light** ("Quiet Air", the default — light northern mist glass with Window Light, Pearl Edge and an optional Cloud Shadow drift) and **Celestial Atlas** (opaque ink-navy chart paper, brass gold, serif titles). Settings switches between them; stored legacy values (A–D) resolve to Frosted Light.
- **Screen consistency:** all active screens — Today, Projects, Spheres, Menu, Habits, detail views, and Sign-in — share one cohesive sky-and-glass framing. On wide desktop viewports (`> 440 px`), the panel floats cleanly with rounded corners on all sides.
- **Sphere & habit colors:** color lives in glowing orbs, dots, progress segments, and accents rather than heavy card backgrounds. Expanded muted/luminous palette tuned for dark glass is tracked in `#95`.
- **Icons:** Lucide and matched SVG icons (`paths.ts`, `lucide.ts`), never hand-drawn.
- **Motion:** calm, weightless animations (`ease-out-quint`, zero bounce), always disabled under `prefers-reduced-motion: reduce`.
- **Week and calendar label:** the month label has no star.

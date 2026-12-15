# Design Specification — Ursa App

> **About this document**
> It follows sections 1–3 of the [product specification](product-spec.md): the general picture first, details second. Every screen state must be described; otherwise a decision is invented during implementation and comes out different in different places. Decisions are listed without conversational history; dates in parentheses are decision dates, and `#N` refers to an issue.

## 1. Feel and principles

- **Feel on opening:** airy, calm, minimalist, harmonious.
- **Visual direction (2026-12-15):** **Theme D ("Night Glass")** — clean smoked-crystal frosted glass layered over the night aurora sky — is the **sole active design** of the application. Legacy opaque Themes A, B, and C are retired. A paired daytime light-glass theme over a light sky may be added later using the same semantic glass token layer.
- **Unwanted:** visual noise, nested card-in-card borders ("Russian-doll" framing), sub-tasks (they hide part of the work), a complex priority system, and stressful gamified percentages.
- **Transparency:** the application uses layered frosted glass with calibrated light-on-dark inks and a strict 5-tier elevation hierarchy; see [design-system.md](design-system.md).

## 2. Screen map

- **Bottom bar:** Today, Projects, Spheres (a section expands with a soft animation and reveals its name when selected). A Diary tab was reserved and later became the Menu tab (#332).
- **Top bar of Today:** the filter "All / Tasks / Habits" in a row with the inbox box button, above it the day strip and calendar, the month, settings and the grouping switch.
- **Project:** a switch between "data" mode and "notes only" mode. A "lifetime" mode is deferred.
- **Large screens** (a desktop browser): for now as on a phone, a centered column. A dedicated layout (tasks and projects at once across the screen, perhaps charts) comes later.

### 2.1 Inbox and Someday

- **Inbox:** tasks without a sphere and without a project. **Someday:** tasks without a date. The two are shown as **one list** (#123): a "sort" button replaces the earlier switch, with the options by date, by sphere, by project, latest added first (default) and first added; the choice is remembered. "Add" here creates a task without a date.
- A task that has both no project and no date appears in both. Once it gets a date it leaves Someday; once it gets a sphere or a project it leaves Inbox.
- A task that has a date but no sphere appears in Inbox as well as in Today (2026-11-28).
- "Add task" sits at the top of the box sheet, so a long list does not make adding hard (2026-11-28).
- The box button has no counter. An empty box is paler; a full one is brighter. The button background matches the other buttons, and only the icon is paler. The sheet rises higher than other sheets. Its title is "Inbox", not "In". Two round buttons (a box and a calendar) switch between modes (the single switch was not obvious).
- The confirmation button when uploading from a file reads "Upload", not "Merge".

### 2.2 Quick entry

No large global "+" button. Adding happens inside a part-of-day block. If the user adds into a block (Morning / Day / Evening / Any time) and touches nothing else, the task takes that part of the day by default. The top row of the add card (flag · −15m · +15m · … · Done) gains an Inbox box button to send a task to Inbox without choosing a sphere or project.

### 2.3 First run

Offers the ready-made eight spheres, a button to add your own, and the ability to rename them. The starting set is the classic wheel of life: family and friends, partner, career, finances, health, home, leisure and creativity, personal growth.

## 3. Today

### 3.1 Parts of the day and groupings

- Default: Morning / Day / Evening / Any time, each block with a counter and its own "+". A moving time line (a thin line with the current time, passing between tasks) is one of the grouping options.
- A grouping switch sits next to the settings gear: the same round icon button, opening a menu of modes with icons. The icon for parts of the day is a sunset over the horizon (the first sun-like icon looked like a brightness control).
- Modes: by parts of the day · by spheres · by projects · **"Now and Later"**.
- **Now and Later** (an ADHD-friendly mode): the user drags 1–3 tasks to "Now" to focus on them; "Later" is muted. The count is not limited in code. When "Now" is done, the next tasks are dragged from "Later". "Now" holds the dragged tasks; "Later" holds the muted ones and, at its end, the completed ones (#126). The hint inside "Now" is plain text without a plate. In "Later" the other tasks form one muted list. In Theme D, the "Now" block may sit inside a single subtle glass container while "Later" stays flat rows with hairline dividers, separating focus from background without visual noise (2026-12-15).
- An unfinished task in "Now" moves the next day to "Any time" of the parts-of-day mode.
- **Memory of the mode:** every day starts in the parts-of-day mode; if the user changes the mode during the day, it is kept until the next day.
- **A task in several spheres**, in the by-sphere mode, shows only in its first sphere; the other spheres appear as colored dots on the card.
- **Tasks without a sphere or project** have a group at the bottom, "No sphere" / "No project", **always visible**, even when empty. Dragging a task from it into a sphere assigns that sphere. The group's sphere on "+" is only a hint; choosing another sphere replaces it.
- Dragging a task between spheres replaces its sphere. A second sphere is added by hand: tasks in several spheres are not the common case.
- **Empty spheres and projects** in groupings are shown, empty ones paler. If a task has no sphere, the user can add it in settings and the group appears.
- **The sphere icon** in the bottom bar and groupings is a ring made of parts (chosen from several variants).
- **A new day starts at 04:00:** a task completed before 04:00 counts as the previous day, and carry-over runs after 04:00.

### 3.2 Task row and card

- A round checkbox on the left (21 px for tasks and dashed placeholders, 24 px in first run), a title, and a time. Completed tasks fade: a soft check mark in a circle and a struck-through title. The time stays after completion (see 6.4).
- **Surface (2026-12-15):** tasks are borderless rows on the single glass panel separated by hairline dividers aligned with the row text (no nested card borders).
- **Dragging:** a long tap grabs the row, with no handle icon and no dashed placeholder; it snaps to the target by itself. The same applies to spheres. Dropping into a new place draws the new place immediately and the item glides in smoothly from where it was released. The dragged row lifts into denser frosted glass with `--pop-sh`.
- **A task note (2026-12-15):** sits quietly inline beneath the task title (aligned with the text, with a subtle pin/note cue) rather than as a separate card or plate.
- **Active timer indicator and floating pill (2026-12-15):** while a timer is running on a task, the task row itself shows only a compact, quiet indicator (a subtle glowing dot with elapsed time) rather than full controls, keeping the row uncluttered. Controls live in the floating timer pill above the bottom bar: a compact progress/activity ring, the task title, elapsed time, pause/resume, and a quick-complete (`✓`) button so the user can finish the task directly from the pill without scrolling back to it.
- **The "…" menu** has icons: reschedule to tomorrow and delete live here. The date control reads in words ("with a date", "tomorrow", "no date") rather than a calendar number.
- **Spent time** sits under the note. "−15m / +15m" buttons adjust it (in the task sheet: the time between them; a tap on the number opens manual entry).
- **Task sheet decluttering (#90):** spheres are collapsed to the selected ones and the three most recent, with "more…" for the rest and a soft expand animation; the expanded list collapses by a "collapse" chip, and selected spheres move to the front. "When" uses icons in one row with the selected one named. A "Project" row (a pill with a pop-over) assigns a task to a project from its sheet (#56).
- **Repeats (#84):** daily / weekly / monthly (+ yearly) rules in the task menu, an end (never / until a date / N times), an icon ⟳, an edit that changes only future occurrences with no "this or all" dialog. A skipped occurrence fades and is not struck through; auto-carry-over does not move it. A completed occurrence can be marked retroactively. A dot above a future day appears only for an occurrence that is an event, not a routine. "Convert to habit" comes after habits.
- **Count under the list — the day total:** a large, thin figure ("4h 52m", the sum of time that day) with an arrow, and below it time per sphere from largest to smallest. This large display total is kept as a calm visual anchor at the bottom of the list and is never compressed into a small pill. Time spent on a task that is not in that day's list (rescheduled, without a date, deleted, cancelled, project inactive) does not change the total; a pale row under the total shows its name, the reason and the time (#118, #192). Sphere totals count only tasks of the day's list.
- When a day other than today is selected, a button "↶ Today" appears at the top.

### 3.3 Day strip

- Day circles in a strip. The selected day grows slightly with a soft shadow; the underline under it **travels dynamically** to the selected circle, and the circle "pops" smoothly on selection. The same animation applies to every day. "↶ Today" returns to today's circle. A short graphite underline marks today (decided after trying nine variants); there are no black outlines anywhere.
- Day circles can show the **photo of the day** for past or current days (under a dark mask) and a dot for future days that have tasks (#67). Any photo badge on a day circle sits cleanly at the outer bottom-right corner of the circle and never overlaps the day number (2026-12-15). Mood is not shown on circles ("too many dots").
- The strip is also available through a **month calendar** (#110): it opens from the calendar icon to the left of the month (and by tapping the month name). The main screen slides right and the calendar slides in. A tap on a day selects it; the small calendar icon returns to today. Months are a vertical feed. Weeks start on Monday, and a day circle is the same shared function as in the strip.

### 3.4 Day notes and photo of the day (#48, updated 2026-12-15)

Short notes and a single **photo of the day**, entered from "+" through the switch "Task / Habit / Note" (text, photo, or both; the time is the moment of writing). With the standalone Diary retired, the photo of the day also has a one-tap quick slot inside the Today pull-down (and on re-tapping the already-selected day circle) so a daily moment can be attached without scrolling. The attached photo renders inside that day's circle in both the day strip and the month calendar, and appears quietly in the "Day notes" block at the bottom of Today.

### 3.5 Pull-down and sheets

- Sheets (settings and others) can be dragged up and down with a finger and return to their place when released. Pulling a sheet all the way down closes it.
- **Day-summary pull-down (refined 2026-12-15):** pulling the Today panel down reveals the Day-horizon summary directly over the sky in frosted glass, sized to fit cleanly without scrolling (folding the old standalone streak tile into Habits and Week pulse). Time by sphere is shown in hours and minutes (never percentages), and the 7-day week pulse uses the same circular orbs as habit heat maps (#463). While the owner evaluates both layouts on live data, Settings offers a device-level variant switch (`src/lib/variants.ts`) between two layouts:
  - **Structured tiles (Variant 1):** paired *Tasks* and *Habits* ring tiles (current streak inside Habits), wide *Week pulse* (7 circular orbs with `streak · record`), and wide *Time spent today* stacked bar with sphere hours.
  - **Calm editorial (Variant 2):** one primary card pairing a large light-weight time readout (`36 px` light) and inline task/habit counts with a thin concentric dual ring (no glow) and a `3.5 px` hairline sphere-time ribbon, above a compact *Week* card of 7 quiet circular orbs.
- Refresh by pulling uses an icon without a button, following the system indicator on iPhone, and refreshes the screen the user is on, not "Today" (#50, #55).
- The bottom bar is bright crystal frosted glass, elevated distinctly above the main panel with a crisp `1 px` directional specular rim and shadow (#54).

## 4. Projects

### 4.1 List

- Large full-width cards; a compact two-column grid is a separate switch (a sort-like button), not automatic. The year strip sits above the list.
- **Card (task 9.1).** Solid card with the application's corner radius. At top right a circle with the project's custom icon, and below it a deadline ring (the number of days inside; fill = the share of time elapsed from creation to the deadline; ring 5 px; icon circle and ring both 46 px). At bottom left the project name with the sphere under it; at bottom right the counters: time · tasks done · habits. Card height 152 px. The status appears as text, an icon and fading.
- **Without a picture:** a pastel gradient of the sphere color, mixed 40% with a gray of the same brightness, dark text in a smart dark gray (#3E444D), no text outline. With a picture: white text with a dark veil; on light covers, the dark veil is removed and the white text gets a small soft shadow; the icon circle and ring sit on dark frosted glass.
- **Statuses:** active (icon: a partial circle), frozen ❄, completed ✓, cancelled ⊘, closed (half-filled circle, #76). "Cancelled" means irrelevant or abandoned. "Closed" means not finished but the user does not want to resume it, and it is not called "failed". The deadline of a closed project is not shown.
- **Inactive projects** appear in the list in collapsed sections: Frozen, Completed, Closed, Cancelled (a single archive if it becomes bulky). The sphere screen shows the same projects.
- **"Add project" button:** the same tone as task cards for the theme, with a plus and no depth (#53).
- **Years (task 9.1):** a row of five years with the current one centered; a floating underline directly beneath the selected year (travels, and the year "pops" like a day); tapping the current year centers it (#51). Under it a year progress bar: a soft fill under the months, up to today's date (exact by day), the current month bolder and the future ones paler; completed years are fully filled. The project's year is chosen in project settings and defaults to the current one. Moving to a new year is a chance to create a new goal and review the past one; an "AI navigator" analysis is in "Later".
- **Project settings sheet:** icon (the "Pick an icon" sheet, no gray backdrops, the selected one with a thin ring), name, vision, picture (upload ⤒ and remove 🗑 as icons without pills, right-aligned under the picture; remove only when there is a picture), year as a dropdown, a "Deadline" toggle with the date in the same plate behind a thin divider, spheres, the Obsidian note, links, delete. Statuses are an icon plus a word, no pills; the selected one dark and bold. Section captions have an 18 px top margin.
- **Projects pull-down dashboard (2026-12-15):** pulling the Projects panel down reveals the Year / 7–30 day horizon dashboard directly over the sky in frosted glass, completing the three-screen dashboard family (**Today** = day pulse · **Projects** = goals & trajectory · **Spheres** = life balance). It answers four questions without percentages or judgmental tone: *"Toward goals vs routine"* time balance (with a `7 d / 30 d` switch, realizing the core goal-vs-busywork question from `docs/product-spec.md`), nearest deadline / active milestone progress, projects gently awaiting attention (missing a Next Step or quiet for more than 14 days), and the selected year's summary (automatically serving as a calm annual review when viewing a past year). Shares the same Settings variant switch (`src/lib/variants.ts`) while the owner tests both presentations:
  - **Structured tiles (Variant 1):** wide *"Toward goals vs routine"* bar (`7 d / 30 d`), paired *Nearest deadline* ring tile and *Awaiting attention* count tile, plus a wide *Year summary* tile (status counts and hours invested in goals).
  - **Calm editorial (Variant 2):** a top *"Where time goes"* card contrasting large light-weight project hours against muted routine hours above a monochrome frosted split bar, paired with an *"In motion"* card showing thin horizontal **milestone path lines** (`●—●—●—○`, with a subtle dashed line and *"awaiting next step ›"* for projects without a next step) above a minimal year bead strip (`● ● ● ○ ○ ○ · N h · M completed`).

### 4.2 Project screen (task 9.2)

- Opens as a separate page over the list with a back button.
- **Layout:** a cover with the icon circle at top left; directly under the cover, on one row, the name (`text-h2`, 18 px) with the sphere under it on the left and the status on the right; under the status "N days left" (or "deadline today", "overdue by N days" in pink-red); there is no deadline ring. Sections are separated by 30 px.
- **Status:** tapping an icon button colors it and the status text (green for completed, blue for frozen, red for cancelled, plus the closed button); there are no dialogs and no confirmations; tapping a colored button again returns "in progress". Open tasks stay in the project and leave Today with it.
- **Vision:** "+ Add vision" is a plain gray line with a plus, not a task.
- **Next step:** one slot above the task list. A task is assigned by dragging it with a long tap into the slot or through "Make next step" in the "…" menu. It immediately becomes first in the project's list; with a date it also appears in that day's list. When the next step is completed it goes down to completed tasks, and the slot empties with the plain text "Choose the next step". Dragging a task out of the slot highlights the target section ("With date" or "Someday"; a missing section appears), and the "Remove from next step" menu item also works. Only the hint text and a section title highlight, not plates.
- **Tasks order:** the project's own order by dragging. The sections "With date" and "Someday" separate the tasks.
- **Open tasks on a status change:** on freezing they freeze with the project; on completing or cancelling they stay in the project and leave Today with it.
- **Habits** can be part of a project: a "Habits" block, and the ⟳ counter on the card counts project habits.
- **Milestones** (named "Stages" in the interface since 2026-12-03, #96): marks the user reaches on the way to the goal, for example for a video channel: make 100 videos, get 200 subscribers, reach monetization. They are part of a project and are **not tied to tasks** (that would complicate the system). Sub-tasks are not part of the product.
- **Notes (task 9.4):** a note is a date, a text and at most one photo. The notes feed lives inside the project, under a "data / notes" switch. In "notes" mode the row "Write a note…" with a plus is at the top of the feed; a tap opens a sheet: text, 📷 photo, date (today by default). Tapping a card opens the same sheet for editing; "…" on the card offers edit and delete (with confirmation). Swipes are not used. In "data" mode there are no notes and no note row. `obsidian://` links in a note, task and vision appear as the note's name. A photo goes to the vault together with the bridge (task 13); only text goes to the log for now.
- **Data mode contents:** description, vision, year, deadline, activity chart, the buttons to complete / freeze / delete, tasks, icon selection, milestones, time spent (with manual entry), the count of done tasks.

## 5. Spheres

- **List:** a glowing icon (with a warm inner highlight), the name, under it time · done tasks · habits for the period, and a quiet right chevron (`›`) indicating that tapping opens the sphere screen (2026-12-15). The sphere's color is assigned automatically and can be changed in the sphere's settings. Reordering is by long press. The list has no percentage progress rings, no overall balance score, no priority filters, and no search bar.
- **Sphere screen (#5):** a halo in the sphere's color, a glowing icon, a large name, ‹ › arrows to neighboring spheres, "what it includes" in gray → vision → activity → the sphere's projects grouped by year with "+". It opens by tapping a sphere; editing is under "…" on the sphere screen, as with a project. Only projects, vision, activity and data for the balance wheel belong on the screen.
- **Not in the first version:** "Focus on the sphere", AI navigator remarks, "how I want to feel", the balance wheel.
- **Active day of a sphere:** a task of the sphere is completed, or a habit of the sphere is marked, and at least 15 minutes were spent on the sphere's tasks (#5).
- **Activity periods:** the period selector offers week, month and year with a view switch (bars · line · heat map) while the user decides on live data; surplus views are then removed. A bar's height is the invested minutes. The heat-map view shares the unified circular orb language defined in section 6.2 (#463).
- **Removing or archiving a sphere** is an open question (see the product specification).

### 5.1 Balance of spheres (#101, tasks #150–#156)

Three layers that are never merged into a single number:

1. **Where did the time go?** Shares that add up to 100%, a mix of time and counts with a breakdown on tap.
2. **Is it enough?** Rhythm: active days against "I want N days a week", optional per sphere.
3. **How do I feel in it?** A 0–10 rating with history, "when it is wanted".

Rules: computed from the `sphereIds` of tasks, not of projects. Tasks without a sphere form a gray "No sphere" piece in shares and are not in the wheel. A habit has a "Count toward balance" switch (default yes, "quit" habits no); a count habit counts as one item a day; a timed habit counts minutes plus one item. A task in two spheres splits shares equally and counts toward rhythm in both. The week is calendar, from Monday, with a day from 04:00; last week is shown palely. Shares are for day / week / month, rhythm for week / month. Tone is gentle: no red, "3 of 5" instead of a percentage, a sphere without a rhythm shows "last time N days ago", there is no overall rating, and an archived sphere is gray in past periods and absent from the wheel. The wheel: a sector's length is the feeling and the arc is the rhythm. The wheel's center shows the sphere that grew most (most active days gained against last week; ties by minutes; if none grew, the one with most active days); "focus on a sphere" (later) takes the center instead.

**Spheres sky navigator & unified resting horizon (2026-12-15):** to keep the closed main panel at the exact same vertical horizon across all three primary tabs (eliminating the vertical jump when switching between Today, Projects, and Spheres), the Spheres sky header places a compact **period navigator** directly below the title — mirroring Today's day strip and Projects' year strip + progress bar:
- A period row over the sky with previous/next arrows (`‹ 14–20 Dec ›`), a `Week / Month` switch, and a compact period-total pill (so browsing past weeks or months works even with the pull-down closed).
- Directly beneath it, a thin **`4 px` multi-color hairline bar** showing the period's sphere time distribution (matching the height and rhythm of the year progress bar in Projects).

**Stars & Wheel pull-down visual presentation and motion (2026-12-15):** the pull-down above the Spheres list reveals the Week / Month horizon directly over the sky in frosted glass beneath the sky period navigator, with a "Wheel / Stars" segmented switch (leaving **Stars** as the app's singular celestial centerpiece while Today and Projects stay quiet). In **Stars**, sphere points form an open, serene celestial constellation (evoking Ursa) with no interior polygon fill: quiet/untouched spheres gather in a small glowing cluster near the center (`~12–16%` radius) while active spheres extend outward, joined by extra-fine star-to-star color-gradient filaments (`~0.8–0.9 px` hairline with a whisper-soft glow) over faint gossamer rings and outer color anchor dots beside each label. Each star has a warm pearl-white core, a feathered pastel halo in the sphere's color, and delicate 4-point diffraction spikes scaled by activity, with an optional pale dotted silhouette of last week. Motion is weightless and calm with zero overshoot (`ease-out-quint`): on reveal, fine threads trace gently as stars awaken one by one like twilight; at rest, halos breathe slowly (`7–11 s` desynchronized) alongside distant stardust and an occasional faint shooting star; tapping a star releases a single dissolving light ripple, draws a quiet dotted filament from the center, dims unrelated stars and threads softly, and cross-fades the bottom insight tiles into a focused sphere card. The primary morph switches smoothly between **Week and Month** (or adjacent weeks); an optional day-by-day "week unfolding" replay animation may be enabled via a separate setting. Under `prefers-reduced-motion: reduce`, ambient and entrance motion are disabled. Beneath the chart, two gentle frosted-glass insight tiles highlight the brightest sphere and the quietest sphere using warm, non-judgmental copy (e.g., *"Brightest · 5 of 5 days"* and *"Quietest · last time 4 days ago"* — never percentages, warning icons, or harsh labels such as "lagging").

## 6. Other screens and parts

### 6.1 Diary (tasks #158–#160 — retired 2026-12-15)

> **Owner decision (2026-12-15):** the standalone Diary section is not being pursued; its photo-of-the-day capability lives in Today's Day notes and day circles instead (sections 3.3–3.4). The notes below remain for historical reference on the existing `/diary` route.

- One entry per day. Day logs do not enter the diary.
- The mood is stored in the entry (`mood`). In the vault an entry is a separate note linked from the daily note by a wikilink, marked as from the application; the owner's manual notes stay in Obsidian only. Logs go in the daily note's `## Ursa App` section. There is synchronization of logs and the diary between Obsidian and the application.
- An empty entry prompts "how did the day go?"; a few phrases in any order. Practices (a theme of the day) come later.
- A day card: date · ♡ (favorite) · mood as five dots without labels (the neutral one in the center; the card takes a solid light color of the mood) · one photo · text. The tab is a feed of days with the newest on top and a year strip. The photo of a day appears in its circle in the Today strip. Mood appears only in the diary.
- Agents read the diary but never write to it; they only suggest.

### 6.2 Habits

- **Types:** yes / no · by time · by count · by quantity. **Direction:** build / quit.
  - Yes/no: mark the day done or not.
  - By time: "Diary, 0m of 15m" (manual entry, no timer in the first version).
  - By count: "Medicine, 0 of 3", marking one at a time; ⊖ undoes.
  - By quantity: "Steps, 4000 of 10000"; the day is filled partially; with no step a tap opens input.
  - Build: mark each day it is done. Quit: done by default, mark only days with a slip; the streak counts days in a row without slips. For "quit" habits with a count, "No more than per day" is a limit and a slip is only above it. For "yes/no", a tap sets a slip.
  - **Editor sheet (rebalanced 2026-12-15, #461):** aligns with the decluttered task sheet (#90). Primary "Done" and "…" (holding *Archive* and *Delete* when editing) sit in the sheet header; a circular color orb beside the title opens a compact 10-color tray instead of two tall rows of swatches; "How to track" and "Part of day" are single-row 4-option segmented bars (no orphan wrapped chips); daily goal and tap step sit in a clean 2-column pair; weekdays show a quiet live rhythm summary beside the label (*Every day*, *Weekdays*, *N d/wk*); spheres use the same collapsed picker as the task sheet (selected + 3 recent + *more…*); Project and "Count toward balance" sit cleanly beneath a hairline divider. Section labels use generous top spacing (`16–20 px`) and tight bottom spacing (`6–8 px`). Reminders and categories are later.
- **All Habits screen (rebalanced 2026-12-15, #461):** uses a single `+` round button in the sky header (matching Spheres, removing the duplicate add button below the heading) and starts the panel directly with the active habits list (each row showing the colored habit icon, plan text, a quiet current-streak pill, and a right chevron `›`), followed by a compact collapsible "Archive (N)" toggle at the bottom.
- **On Today** a habit is shown alongside tasks in every grouping (the same groups and dragging, including "Now", #125), with a progress bar and a counter depending on its type. Habits have no card border and are distinguished by a colored circular icon (with a subtle matching glow) in place of the checkbox and a tinted progress track underneath (2026-12-15). For count and quantity habits, a segmented progress bar in the habit's color and a compact paired `− | +` stepper pill on the right make increments and undos explicit and tactile (2026-12-15, #443). The counter uses `font-weight: 600` (`tabular-nums`) for crisp legibility on dark glass, and the 7-day strip visually marks the selected/today day. The sphere name is omitted from the row so it stays compact; the "•••" button is absent, and manual input opens on a long tap on the counter. The "Add" button comes first in every block in every mode.
- **A habit starts** on the day it is assigned and is not shown on earlier days; it ends on the day it is finished and is not shown later. The "Add habit" button is always first in "Habits".
- **Habit page & unified circular heat maps (refined 2026-12-15, #463):** the header shows a luminous glowing habit orb with a white icon over the sky (matching Spheres). Streak (with best record quietly beneath), Week, and Month counts sit inside one compact 3-column frosted glass metrics strip with vertical hairline dividers instead of three stacked cards. All three heat-map periods — **Week / Month / Year** (shared with Sphere activity) — speak one unified **circular orb language** instead of mixed square tiles and GitHub rectangles:
  - **Week:** 7 tactile circular day orbs with SVG progress rings for partial goals, full glowing orbs for 100%, a crisp white halo ring on today, and miniature quiet dots for off-schedule days.
  - **Month:** circular calendar grid (`border-radius: 50%`, matching Ursa's month calendar), SVG progress rings on partial days, full glowing orbs with legible text contrast on light habit colors, crisp white ring on today, and quiet compact month arrows directly on the glass panel.
  - **Year:** circular micro-orb dot-matrix (`~9 px` round dots) scaled by color intensity/glow, creating a starry tapestry of the year.

### 6.3 Settings, Menu, shell and misc

- The settings sheet offers themes, the display of rating, and downloading / uploading data. Themes are listed in [design-system.md](design-system.md).
- **Menu screen (#332, refined 2026-12-15):** no outer `[data-slot="panel"]` glass sheet — section tiles float directly over the starry sky in a 2×3 grid so the sky stays open and glass never stacks redundantly on glass. Active sections (Habits, Inbox) use crisp white-frost tiles, while upcoming ("soon") placeholder boxes use quieter translucent glass (reduced opacity, subtle outline, no heavy elevation) and omit the retired "Diary" placeholder. Future sections added here may also feed summary data into the three main dashboards.
- The button labels in the first-run and settings flows follow the vocabulary of the interface in section 7.

### 6.4 Task rating (task 12)

A subjective rating of how performing a task felt, from bad to good. It is entered on the completed task: instead of the ▶ button, which disappears when a task is done, an icon appears (optional). The time stays on a completed task; the rating mark sits beside it quietly. Two inputs are tried (a vertical slider, and five dots where choosing a dot collapses the control to the single chosen mark), with colors that do not compete with sphere colors. Ideas: a scale in one color rather than a rainbow (five shades of one calm theme color); a different shape from a sphere dot (a glowing ring or a small pill); a quiet place: nothing visible but the time until a rating is set, and one mark beside the time afterwards. The model is unchanged: five divisions fall on the same 0–100 scale (0 · 25 · 50 · 75 · 100).

## 7. Text and voice

- The voice of the application is warm, for example "The day is closed, you can breathe out 🌿".
- If a habit has not been marked for a long time, the application suggests nothing; the user decides.

## 8. Visual language

- **Font and type scale (refined 2026-12-15):** Manrope with a compact optical scale (`44 / 24 / 18 / 16 / 16 input / 14 / 13 / 12 / 11 px`; see [design-system.md](design-system.md)). **Corners:** cards 24 px, panels and sheets 28 px. **Titles:** bold (`700` with `-0.015em` tracking in Theme D to counter light-on-dark halation; row titles `500`). **Large thin figures:** display weight 300.
- **Theme (updated 2026-12-15):** **Theme D ("Night Glass")** — clean smoked-crystal frosted glass layered over the night aurora sky — is the **sole active design**; legacy opaque Themes A, B, and C are retired and removed from Settings. A paired **light-glass theme** over a daytime sky may be added later using the same semantic glass token layer, so switching between night and day glass requires only a palette and sky swap.
- **Glass inks (2026-12-15):** inks and borders use a dedicated cool white-on-dark glass scale calibrated for legibility over smoked-crystal frosted surfaces; sphere colors and destructive red stay vivid.
- **Screen consistency (2026-12-15):** all sections — including Diary and Sign-in when updated — follow the same sky-and-glass framing. On wide desktop viewports (`> 440 px`), the glass panel floats cleanly over the full-viewport sky (with rounded corners on all sides and subtle breathing room) rather than clipping flat at the bottom.
- **Sphere colors:** every sphere has its own color, assigned automatically, changeable in the sphere's settings. Color lives in glowing icons, dots, progress bars and accents rather than in heavy card backgrounds.
- **Icons:** ready-made or generated, never drawn by hand. In 2026-12 (#95) 48 new icons from the Lucide library were added to the end of the same icon groups, with the source and license beside the paths; old icon keys and colors do not change. Spheres use the same icon sheet as projects. New muted and pastel colors are shown to the owner first; free choice of any color is not needed.
- **Checkboxes** are made slightly smaller in every place; dashed placeholders match real checkboxes.
- **Sheets and fields (2026-12-15):** sheets use clean smoked frosted glass (`rgba(18, 22, 36, 0.72)` with `white 10%` top sheen, `blur(28 px) saturate(1.15)`, and a crisp `1 px` specular rim) so the aurora sky glows subtly through while subtly lifted fields and unselected chips (`white 8%` + hairline border) stay unmistakably crisp.
- **Motion and animations (planned):** calm, weightless animations build on top of this visual language (always respecting `prefers-reduced-motion: reduce`) — gentle pull-down physics with subtle sky parallax, an occasional quiet randomized shooting star drifting across the upper dark sky band (the same delicate pearl-white streak as in Spheres Stars, firing infrequently every `~18–45 s` at varied position and shallow angle, strictly confined to the upper dark sky behind chrome with `pointer-events: none`), serene twilight awakening and water-ripple tap feedback in the Stars constellation (zero bounce), progressive segment fill on habit steppers, and smooth morphing of the floating timer pill.
- **Week and calendar label:** the month has no star.
- **The date strip text** and other controls follow the sizes in [design-system.md](design-system.md).

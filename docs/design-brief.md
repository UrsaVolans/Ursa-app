# Design Brief — Visual Evolution of Ursa App

> **Purpose of this brief**
> A concise starting point for visual design collaboration on Ursa App. Product structure and functional scope are already settled; this brief sets the non-negotiable guardrails and leaves generous creative space for visual craft, atmosphere, and unexpected visual ideas.

---

## 1. What Ursa Is

Ursa is a personal life-management web application (mobile-first at `390 px`, centered floating column on desktop) connecting **daily execution, annual projects, life spheres, personal state, and everyday life modules** in one calm system — backed by AI agent access (MCP) and optional sync to a Markdown notes vault.

**Emotional tone:** airy, serene, poetic yet practical — like looking at a quiet starry sky at night. Never corporate, never gamified, never nagging.

---

## 2. Information Architecture (Settled)

The structure below is already decided — design work builds on top of it:

- **4 Bottom-Bar Tabs (3 Horizons + Menu):**
  1. **Today** — daily execution & daily pulse:
     - Filters: `All / Tasks / Habits / Notes`.
     - 5 view modes: `Parts of day`, `Spheres`, `Projects`, `Now & Later` (ADHD focus), and **`Timeline`** (new chronological constellation view).
     - **Day strip** opening a **`Week | Month` Calendar** (Month grid + new 7-day Week load cards).
     - **Day notes + Photo of the day + lightweight Mood/Energy check-in** (standalone Diary is retired).
     - Pull-down **Day summary** + floating **Timer pill**. Time spent for the day lives in the Day summary only (#505).
  2. **Projects** — goal execution across years:
     - Year strip + year progress bar, large cards or 2-column grid, collapsed inactive statuses (`Frozen`, `Completed`, `Closed`, `Cancelled`).
     - Project detail (`Data / Notes` switch): cover, vision, single **Next step** slot, tasks, project habits, independent **Milestones**, links, chronological photo notes.
     - Pull-down **Goals & Trajectory** dashboard (time toward goals vs routine, upcoming deadlines, projects awaiting a Next step, selected-year summary).
  3. **Spheres** — life balance & big picture:
     - Sky period navigator (`‹ week/month ›` + thin multi-color distribution bar) matching Today and Projects closed-panel height.
     - Pull-down **Balance** view (`Wheel / Stars` — three separate layers: time shares, weekly rhythm, 0–10 feeling).
     - Sphere detail: halo orb, vision, activity (`Week / Month / Year`), projects by year.
  4. **Menu** — modular life catalog floating over the starry sky (no outer glass panel) + reserved header slot for **Global Search**:
     - **Active:** `Habits` (All Habits + Habit detail page with Week/Month/Year circular heat maps), `Inbox` (unsorted + Someday tasks).
     - **Mind & Time:** `Idea catcher` (non-task sparks → 1-tap promote), `Events & Trips` (unified upcoming timeline → memory archive; yearly recurring events with per-year history; optional Trip blocks for AI-populated logistics, packing checklists, places/tips, photos, and 1-line post-trip weather memory).
     - **Money & Stuff:** `Shopping` (`Buy now` store-grouped checklist + `Wishlist` with 1-tap move to Buy now), `Subscriptions` (recurring payments, monthly total, `Trial` badge, gentle pre-renewal reminders on Today).
     - **Care & Calm:** `Medicine`, `Pets`, `Breathing` (1-tap interactive calm breathing utility over the night sky).
- **Cross-cutting rule ("Core + Light Modules"):** Menu modules live quietly in Menu and surface gently on Today only when relevant on that day (e.g. a renewing trial, a trip prep task, a medication, a pet treatment).

---

## 3. Non-Negotiable Guardrails & Taboos

### Product rules
- **No sub-tasks** anywhere (keep tasks flat; projects use independent Milestones instead).
- **No complex priority systems** (no P0/P1/P2 badges or red flags).
- **No stressful percentages or red guilt indicators** for missed habits, quiet spheres, or balance — use warm, descriptive phrasing (*"3 of 5 days"*, *"last time 4 days ago"*, hours & minutes instead of percentages).
- **04:00 day boundary:** everything before 04:00 belongs to the previous day.

### Technical & accessibility constraints
- **Token-only design system:** all colors, typography, radii, shadows, and spacing live in `platform/src/styles/tokens.css` (enforced by CI). We can evolve tokens freely, but components never use arbitrary one-off values.
- **Input font size ≥ `16 px`:** mandatory so iOS Safari never auto-zooms on focus.
- **Blur performance budget:** `backdrop-filter` is allowed on major surfaces (sky tiles, main panel, bottom dock, timer pill, sheets/menus), **never on individual scrolling list rows** (keeps iOS scroll and drag-and-drop at 60 fps).
- **Graceful fallbacks:** every translucent effect needs a solid fallback for `prefers-reduced-transparency: reduce`, and all ambient motion disables cleanly under `prefers-reduced-motion: reduce`.
- **Single active theme (Night Glass):** legacy opaque Themes A–C are retired. Keep semantic tokens clean so a paired daytime **Light Glass** theme can be swapped in later.
- **Tooling:** no Penpot — collaborate directly from `docs/` specifications, the live `/design` showcase page, and 390 px WebKit screenshots.

---

## 4. Open Creative Exploration (Where Fresh Vision Is Most Welcome)

Please feel free to challenge current assumptions, simplify boldly, and propose unexpected visual solutions across these areas:

1. **Night Glass optics & atmosphere**
   - Refining glass translucency, crisp `1 px` specular edges, text legibility on dark frost, elevation separation between sky / panel / floating dock / sheets, and the night sky backdrop (`frost-sky.webp`).
   - Exploring how the same semantic token structure can gracefully support a future daytime **Light Glass** mood.
2. **Pull-down dashboards (Today · Projects · Spheres)**
   - The functional questions for each horizon are defined in [design-spec.md](design-spec.md), but their visual layout, data visualization, typography, and rhythm are completely open to better or more original ideas.
3. **Sphere & habit color palette (`#95`)**
   - Designing a harmonious set of luminous pastel/muted colors that glow cleanly over dark glass without clashing or overpowering row text.
4. **Timeline mode on Today**
   - Bringing the chronological view to life with a delicate, unobtrusive aesthetic: a thin luminous vertical thread, a softly glowing star for "Now", smaller anchor stars for Morning / Day / Evening, completed tasks and day notes flowing naturally along the line, and quiet habit markers.
5. **New core visual patterns**
   - **Week overview (`Week | Month` in Calendar):** 7 calm scrollable day cards that communicate weekly load at a glance without feeling dense.
   - **Day state (Mood / Energy) on Today:** a subtle, inviting daily check-in integrated into Today without visual noise.
   - **Grouped Menu over the open sky:** distinguishing active modules from upcoming placeholders cleanly while leaving natural room for Global Search.
6. **Signature visual moments for upcoming modules**
   - **Breathing:** an iconic, serene 1-tap breathing experience over the night sky.
   - **Events & Trips:** cards that feel exciting while upcoming (countdown, cover) and warm once archived into a memory album (photos, impressions, 1-line weather memory).
7. **Unexpected visual opportunities**
   - Micro-interactions, subtle transitions, visual hierarchy improvements, or quiet delights anywhere across the app that deepen Ursa's calm starry-glass identity.

---

## 5. Reference Documents

- [product-spec.md](product-spec.md) — product purpose, principles, and module map
- [design-spec.md](design-spec.md) — screen-by-screen behavior and states
- [design-system.md](design-system.md) — typography scale, spacing, radii, tokens, components, and icons
- `/design` route (after sign-in) — live token, component, and icon showcase
- [archive/retired-specs.md](archive/retired-specs.md) — retired legacy concepts (do not design from this)

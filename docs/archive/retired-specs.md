# Retired Specifications and Historical Notes — Ursa App

> **About this archive**
> This document holds retired design directions, superseded screens, legacy storage constraints, and completed migration history moved out of active specifications so active docs stay concise. **Contributors and AI agents must not read or implement from this file** unless a task explicitly asks for historical context.

---

## 1. Legacy Themes A, B, and C (retired 2026-12-15)

The original prototype shipped three opaque light themes switched in Settings, plus an early light-frost Variant 2 of Theme D (2026-12-13). On 2026-12-15 the owner retired Themes A, B, and C in favor of **Theme D ("Night Glass")** as the sole active design (migrated in #441), with a future paired daytime Light Glass theme planned on the same semantic glass token layer.

### Legacy theme surfaces

| Theme | `note` | Background (`bg-app`) | `card` | `edge` | `soft` |
| --- | --- | --- | --- | --- | --- |
| A | `#F5F6F8` | `#FBFBFC` | `#EEF0F3` | none | `#E2E4E6` |
| B (old default) | `#FBFBFC` | `#F6F7F8` | `#FFFFFF` | none | `#ECEFF2` |
| C | `#F2F3F9` | lilac-blue gradient | `#FCFDFE` | `#FFFFFF` | `#DCDEEB` |

### Legacy opaque color palette (Themes A, B, and C)

| Color | A and B | C | Legacy usage |
| --- | --- | --- | --- |
| `ink`, `ink2`, `ink3` | `#121416`, `#596069`, `#979EA7` | `ink2` `#5B6080`, `ink3` `#9A9FBE` | text: primary, secondary, muted |
| `ink4` | `#A7ADB5` | `#A9AEC6` | quietest text |
| `line` | `#B2B7BE` | `#B3B7CD` | thin lines, empty checkboxes |
| `gray-soft` | `#F3F5F7` | `#E0E2ED` | input fields, ghost buttons, segmented switches |
| `sel` | `#646B75` | `#666B84` | selected chips and buttons |
| `sel-strong` | `#535961` | `#545A72` | today marker, toggles, primary button |
| `seg-on` | `card` (A), `chip` (B) | `card` | selected segment |
| `sheet-task-*` | `#FAFAFB` (B) | `#FAFAFB` | task cards inside sheets |

### Early "no transparency" & Penpot notes

- On 2026-11-28 the original prototype avoided transparency entirely, drawing faded states with solid light colors and tinted "smart grays" (8% blue).
- Early Theme D ("Variant 2", 2026-12-13) used light white-frost glass (`white 62%` panel with dark ink) based on an early Penpot mock-up ("Ursa - start screen"). Penpot was discontinued on 2026-12-16 due to instability; design work now starts directly from `docs/` specifications, `/design`, and 390 px screenshots.

---

## 2. Standalone Diary Screen (retired 2026-12-15)

Originally planned as a dedicated fourth bottom-bar tab (`#158`–`#160`), the Diary tab was replaced by **Menu** (`#332`), and the standalone Diary screen was retired on 2026-12-15. Its active capabilities moved directly into **Today**:

- **Photo of the day** → Today Day notes and day circles (`#467`).
- **Day mood / energy state** → lightweight daily check-in on Today.
- **Event & trip memories** → archived cards in **Events & Trips**.

Historical standalone Diary specification (kept only for reference while the legacy `/diary` route and `diary` database table remain intact for export compatibility):

- One entry per day; day logs did not enter the diary.
- Stored `mood` (1–5 dots without labels; card tinted by mood), `fav` (♡ favorite), optional `photoId`, and `text`.
- Displayed as a reverse-chronological feed of day cards with a year strip.
- Agents could read entries but never write to them.

---

## 3. Prototype History (2026-11-27 – 2026-12-10)

The static JavaScript prototype lived in a cloud sandbox with JSON-box storage and was replaced in production by the TanStack Start + PostgreSQL application (`platform/`) on 2026-12-10 (`#176`). The prototype code was removed from the repository in `#434` (preserved in git history and the owner's archive).

### Prototype delivery milestones

| # | Milestone | State |
| --- | --- | --- |
| 1 | Bridge agreement and data schema | Done 2026-11-28 |
| 2 | Shell: empty app with bottom bar (Today / Projects / Spheres) and three themes | Done 2026-11-28 |
| 3 | Data protection: JSON export/import and backups | Done 2026-11-28 |
| 4 | Spheres and first run: 8 classic spheres, rename, add custom | Done 2026-11-28 |
| 5 | Today: parts of the day, adding inside a block, time adjustments, drag, day total, day strip | Done 2026-11-28 |
| 6 | Inbox / Someday sheet | Done 2026-11-28 |
| 7 | Auto-carry-over (unfinished → tomorrow; after 7 days → Someday) | Done 2026-11-28 |
| 8 | Today groupings: parts of day / spheres / projects / "Now and Later" | Done 2026-11-29 |
| 9 | Projects: 9.1 list & year strip (2026-11-29), 9.2 project screen (2026-11-29), 9.3 milestones, 9.4 notes & photos (2026-11-30) | Ported to `platform/` |
| 10 | Sphere screen: halo, projects, vision, activity | Ported to `platform/` |
| 11 | Habits: 4 types × build/quit, Today integration, heat map | Ported to `platform/` |
| 12 | Task rating (0–100 subjective scale) | Carried to backlog (#7) |
| 13 | Vault bridge (outbox + local script) | Carried to backlog (#8) |
| 14 | Trial week on real tasks | Carried to backlog (#9) |

### Legacy prototype rollout notes

- Prototype data was intentionally not migrated (`#174` dropped on 2026-12-07); the production PostgreSQL app started clean on 2026-12-10 while the prototype deployment was stopped and archived.
- Side-by-side WebKit screenshots (`#246`) verified parity across P5.1–P5.14 (`#189`–`#202`).

---

## 4. Theme D — "Night Glass" (2026-12-15 – 2026-12-21)

On 2026-12-15, Theme D ("Night Glass") replaced legacy opaque Themes A–C as a sole dark smoked-crystal theme over `frost-sky.webp` (migrated in `#441`). It used a 5-tier white-frost glass elevation ladder (sky controls, sky tiles, main panel, elevated bottom dock/timer pill, and smoked sheets/menus) with `1 px` specular gradient rims and calibrated light-on-dark inks (`#F4F7FF` primary text over `#0A0D1A` night sky).

On 2026-12-21 (`#532`), Night Glass was replaced by the two paired Wave 1 themes (**Frosted Light** as default and **Celestial Atlas**). Any stored legacy `"A" | "B" | "C" | "D"` theme setting resolves to `"frosted"`.

---

## 5. Legacy Sandbox Storage, Prototype Backups, and Platform Migration (P1–P7)

### Sandbox cloud storage limits (2026-11-28)

Before moving to SQLite and then PostgreSQL, the cloud sandbox enforced a 256 KB per-record limit and a 25,000-record total cap. To fit inside those limits, time entries were stored one record per month (`timeLogs/2026-11`), habit marks were later split to one record per habit per day (`habitMarks/<habit>_<day>`), and backups were written in 50,000-character chunks into rotating slots `h00`–`h23` (hourly) and `d00`–`d29` (daily). Those limits no longer apply on PostgreSQL; automated encrypted off-server backups (`platform/prod/backup.ts`) replaced slot-based backups.

### TanStack Start migration checklist (completed 2026-12-10)

- **P1.** Skeleton, local setup, and automated tests (`#171`, `#183`) — done.
- **P2.** Database schema, dates/links, sign-in, and data layer (`#172`, `#184`–`#186`) — done.
- **P3.** Design tokens, base UI components, and icons (`#173`, `#187`, `#188`) — done.
- **P5.** Core screens P5.1–P5.14 (`#189`–`#202`) — done; final phone parity check tracked in `#203`.
- **P6.** Production deployment and prototype replacement (2026-12-10, `#176`) — done.
- **P7.** Agent access via MCP and OAuth (2026-12-10, `#177`) — done.

### Migration lessons recorded on 2026-12-06

1. Prototype first, platform second — validating UX on a real phone simplified the rewrite.
2. Specification before engineering — defining records as table-ready boxes mapped cleanly to PostgreSQL.
3. Permanent IDs, `updated_at`, and soft deletion (`deleted_at`) from day one enabled lossless portability.
4. Design database layout with future apps and AI agents in mind.
5. Draw system boundaries before picking a framework (resolved shared-core vs separate-server design).
6. Do not build shared cross-app code before a second application exists.
7. Match local dev to the real laptop (native Bun + DBngin on macOS; Docker only for deployment).
8. Decide encrypted off-server backups before giving agents write access to personal data.
9. Freeze the prototype before rewriting so parity does not chase a moving target.
10. Decide one question at a time and approve the plan before executing.
11. Carry forward hard-won mobile details: no `ad…` / `banner` identifiers (`#35`), input font size `>= 16 px`, and token-only styling.

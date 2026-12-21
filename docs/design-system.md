# Ursa Design System

> **About this document**
> Authoritative tokens, surfaces, and UI components for Ursa App (Tailwind + CSS custom properties). Legacy opaque Themes A, B, and C have been retired to [archive/retired-specs.md](archive/retired-specs.md).

Purpose: nothing drifts from screen to screen, and a change of appearance ("make headings smaller") is made in one place and applies everywhere. `platform/src/styles/tokens.test.ts` checks the sphere palette and token naming rules.

## Rule

- Text sizes, spacing, corner radii, button sizes, shadows and colors come **only from tokens**: Tailwind classes from the tables below (`text-body`, `p-sp-7`, `rounded-card`, `bg-card`, …) or `var(--…)` in CSS.
- Pixel numbers and `#RRGGBB` colors live **only** in `platform/src/styles/tokens.css`. Arbitrary values in classes (`p-[13px]`, `text-[#333]`) and in `style={…}` are errors. Square brackets may only compose a value from tokens (`w-[min(var(--app-width),100%)]`) or hold a unitless number (`leading-[1.4]`). Exceptions are `0px`, `1px` and `2px` widths (borders, focus outline) and data that is not styling (a sphere or habit color from the database).
- The automated test `platform/src/styles/no-raw-values.test.ts` enforces this: a pull request with raw pixel values or colors fails CI.
- The default Tailwind scales are **disabled**: `p-4`, `text-lg`, `rounded-xl` and `bg-blue-500` do not exist.
- If a size or color does not exist yet, do not invent a raw value: decide with the owner, then add a token to `tokens.css`, a utility to `app.css`, and a row to this document.

## Where things live (`platform/`)

| File | Contents |
| --- | --- |
| `src/styles/tokens.css` | All token values: Frosted Light (default) and Celestial Atlas (`#532`) |
| `src/styles/theme-d.css` | Night Glass sky, panel, dock, sheet, and surface styling |
| `src/styles/app.css` | Tailwind `@theme` mappings and shared rules (`body`, fields, buttons) |
| `src/lib/utils.ts` | `cn(…)` joins classes and knows our token utilities |
| `src/lib/skin.ts` | Theme entry point: `frosted` (default) and `atlas`; legacy values resolve to `frosted` (`#532`) |
| `components.json` | shadcn/ui settings |
| `src/components/ui/` | Base components: card, buttons, sheet, menu, confirm, toast, notice |
| `src/components/shell/`, `src/styles/shell.css` | Shell: bottom bar, "Idea or bug", pull-down, app column (`data-slot="app"`, `"top"`) |
| `src/components/icons/` | Icons: UI icons, Lucide sphere/project icons, glowing sphere orb, "Pick an icon" sheet |
| `/design` | Showcase page displaying tokens, components, and icons (after sign-in) |

Tailwind's style reset (preflight) is **not enabled** so existing heading and paragraph margins remain predictable.

## Text (refined 2026-12-15, migrated in #441)

Optical scale calibrated for Manrope on 390 px screens and dark glass (keeping `input` at `16 px` to prevent iOS Safari zoom and `tiny` at `11 px` for legibility):

| Class | Variable | px | Where |
| --- | --- | --- | --- |
| `text-display` | `--fs-display` | 44 | the large day-total number |
| `text-title` | `--fs-title` | 24 | screen title (month, Projects, Spheres, Menu) |
| `text-h2` | `--fs-h2` | 18 | sheet and dialog titles, years, project screen title |
| `text-h3` | `--fs-h3` | 16 | project card titles, section card titles |
| `text-input` | `--fs-input` | 16 | input fields — **never below 16**, otherwise iPhone zooms the screen |
| `text-body` | `--fs-body` | 14 | tasks, habits, spheres, "Add…", main text |
| `text-ui` | `--fs-ui` | 13 | buttons, chips, part-of-day headings, switches, bottom bar; default size |
| `text-small` | `--fs-small` | 12 | captions, notices, secondary text |
| `text-tiny` | `--fs-tiny` | 11 | weekdays, time, small labels |

Exception: the digit inside the deadline ring has its own size so it fits cleanly inside the ring.

Weights: `font-light` 300 (day-total number) · `font-normal` 400 · `font-medium` 500 (row titles) · `font-semibold` 600 · `font-bold` 700 (screen & part-of-day titles, with `-0.015em` tracking on screen/card titles to counter light-on-dark halation).

The font is Manrope (`font-sans`, default everywhere), bundled locally via `@fontsource-variable/manrope` with no external font requests.

## Corner radii

| Class | Variable | px | Where |
| --- | --- | --- | --- |
| `rounded-xs` | `--r-xs` | 10 | small fields, labels |
| `rounded-sm` | `--r-s` | 14 | small buttons, segments |
| `rounded-md` | `--r-m` | 18 | buttons, pop-overs, notices, fields |
| `rounded-card` | `--r` | 24 | cards, sky tiles, menu tiles |
| `rounded-sheet` | `--r-l` | 28 | panels and sheets |
| `rounded-pill` | `--r-pill` | 999 | pills, chips, bottom bar, segmented switches |

## Spacing

The classes `p-`, `m-`, `gap-`, `w-`, `h-`, `size-`, `inset-` … use names from the spacing scale (`p-sp-7`, `gap-sp-4`, `mt-sp-9`; zero is `m-0`, `mt-0`):

`sp-1` 2 · `sp-2` 4 · `sp-3` 6 · `sp-4` 8 · `sp-5` 10 · `sp-6` 12 · `sp-7` 16 · `sp-8` 20 · `sp-9` 24 · `sp-10` 32

Values outside the scale round to the nearest token (3 → 4, 5 → 6, 7 → 8, 9 → 8, 13 → 12, 14–18 → 16, 23/27 → 24, 34 → 32).

## Round buttons

| Class | Variable | px | Where |
| --- | --- | --- | --- |
| `size-btn-l` | `--btn-l` | 48 | primary: settings gear, ↶ Today, project icon |
| `size-btn-m` | `--btn-m` | 40 | secondary: in sheets, part-of-day controls, color swatches |
| `size-btn-xl` | `--btn-xl` | 60 | picture picker |

Specialized circles: dashed "Add" circle is 19 px (`size-add-dot`); checkbox circle `.chk` is 22 px.

## Shadow

- `shadow-card` (`--sh`) on cards, pills, and round buttons.
- `shadow-lift` (`--sh` + `--sh-lift`) on elevated cards and tiles.
- `shadow-pop` (`--pop-sh`) on pop-over menus and lifted dragged rows.

## Component-specific tokens

Specialized geometry tokens kept in `tokens.css` so no raw pixel numbers appear in components:

| Class | Variable | Value | Where |
| --- | --- | --- | --- |
| `h-nav-btn` | `--nav-btn` | 56 px | bottom-bar button |
| `max-w-app-width` | `--app-width` | 440 px | width of the application column (centered on wide screens) |
| — | `--toast-lift` | 96 px | toast offset above the bottom bar |
| `bg-notice-bg`, `text-notice-ink` | `--notice-bg`, `--notice-ink` | `#FFF4E5`, `#7A4A10` | warning notice strip |
| `max-w-login-width`, `py-login-pad`, `size-login-icon`, `text-login-title`, `p-login-field-pad` | `--login-*` | 340, 28, 72, 22, 14 px | sign-in page layout |
| `ease-soft` | `--ease` | `cubic-bezier(.3,.7,.2,1)` | sheets and day/year strips |
| `bg-scrim` | `--scrim` | black 28% | sheet backdrop dimming |
| `bg-photo-scrim` | `--photo-scrim` | black 86% | full-screen photo viewer backdrop |
| `max-h-sheet` | `--sheet-max-h` | 88% of screen height | maximum sheet height |
| `w-grab-w`, `h-grab-h`, `rounded-grab` | `--grab-*` | 40 × 5, radius 3 px | sheet drag handle |
| `w-menu-w`, `w-menu-w-s` | `--menu-w`, `--menu-w-s` | 270, 250 px | header and in-sheet pop-over menus |
| `size-add-dot` | `--add-dot` | 19 px | dashed "Add …" circle |
| `glow`, `glow-m`, `glow-s` | `--glow-l`, `--glow-m`, `--glow-s`, `--glow-inset`, `--glow-inner` | halo 22 / 14 / 10 px, inner light 10 px warm white 45% | glowing sphere/habit orb; color comes from data via `--glow-c` |
| — | `--app-pad-bottom`, `--dock-w`, `--nav-line`, `--nav-sh`, `--nav-glass`, `--nav-label-w`, `--enter-shift` | 120, 400 px; blur 24 px; label up to 120 px; shift 4 px | shell and floating bottom dock |
| — | `--daybar-w`, `--daybar-h`, `--daybar-r`, `--daybar-inset`, `--daybar-ms`, `--daypop-ms` | 18 × 4, radius 2, inset 2 px; 0.38 s / 0.42 s | day strip active underline and pulse |
| — | `--task-ring`, `--meta-dot` | ring 22 px; sphere dot 8 px | task row geometry |
| — | `--sw-w`, `--sw-h`, `--sw-knob`, `--sw-inset`, `--sw-shift`, `--sw-knob-sh` | switch 46 × 28, knob 22, shift 18, inset 3 | toggle switch |
| — | `--hm-w`, `--sphere-chip-dot` | 52 px; 10 px | hour/minute fields, sphere chip dot |
| — | `--pjcover-h`, `--pcover-h` | 180 px / 120 px | project screen cover / settings cover |
| `size-ms-more`, `w-mspop-w`, `w-mscard-w` | `--ms-more`, `--mspop-w`, `--mscard-w` | 30, 220, 240 px | milestone row actions and cards |

## Theme & Colors — Night Glass (historical; replaced by Wave 1 themes)

> **2026-12-21 (#532):** the active themes are **Frosted Light** (default) and **Celestial Atlas**. Their token values live in `tokens.css`; the art-direction sources are studies 210, 219, 222, 224 and 225. The Night Glass description below is kept as the base the Wave 1 tokens were derived from.

**Theme D ("Night Glass")** is the sole active visual design of Ursa App (2026-12-15). All surfaces and inks are parameterized through semantic glass tokens so a paired daytime **Light Glass** theme can be added later by swapping only token values and the sky image.

> **Migration note:** `src/styles/tokens.css`, `src/styles/theme-d.css`, and Settings retain legacy theme fallbacks until `#441` completes the code migration to Night Glass as the sole theme.

### 5-tier frosted glass elevation ladder

Avoid nested card-in-card borders ("Russian-doll" framing). Night Glass uses **clean smoked-crystal frosted glass** — translucent **white frost (`white 12–24%`) without dark navy pigment**, so surfaces gently lighten the dark sky into luminous silver-slate rather than sinking into it. Pair crisp optical blur (`blur(16–20 px) saturate(1.12–1.25)`) with a **razor-thin `1 px` directional beveled white specular rim** (`mask-composite` gradient border + crisp `inset 0 1px 0.5px`). Calm `frost-sky.webp` (`brightness(0.62) saturate(0.72) contrast(1.12)`) so cobalt tones deepen into cosmic charcoal-indigo while aurora hues glow softly through the glass.

1. **Sky & sky controls (`[data-slot="sky"]`):** directly over the fixed full-screen sky image (`::before` on `data-slot="app"`). Crisp white text (`#FFFFFF`), translucent white-frost round buttons (`white 14%`, `blur(16 px) saturate(1.1)`, `1 px` specular rim). An optional subtle ambient shooting-star layer (`pointer-events: none`, clipped to the upper dark sky band, disabled under `prefers-reduced-motion: reduce`) drifts infrequently every `~18–45 s`.
2. **Sky tiles (pull-down dashboards):** pure translucent white frost (`linear-gradient(160deg, white 19%, white 13%, white 16%)`, `blur(16 px) saturate(1.15)`, `1 px` directional crystal rim, crisp `inset 0 1px 0.5px`) directly over the sky.
3. **Main panel (`[data-slot="panel"]`, `[data-panel]`):** full-width white-frost sheet (`linear-gradient(180deg, white 17%, white 12%)`, `blur(20 px) saturate(1.12)`, `1 px` top specular rim). Omit left/right borders on phone viewports to avoid vertical seams; on wide viewports (`> 440 px`), float the panel with rounded corners on all sides.
   - **Inside the panel:** tasks, habits, and spheres are borderless rows separated by hairline dividers (`white 12–13%`) aligned with row text. Framed frosted containers (`white 9%`) are reserved for the "Now" focus group and standalone card grids (Projects, Menu). Dragged rows lift into denser frosted glass with `--pop-sh`.
4. **Floating dock & timer pill (`[data-slot="nav"]`, timer pill):** bright crystal frost (`linear-gradient(160deg, white 24%, white 15%, white 20%)`, `blur(16 px) saturate(1.25)`, `1 px` directional crystal rim) for the bottom bar; slightly denser smoked crystal (`rgba(16, 20, 34, 0.52)` + `white 16%` sheen) for the active timer pill. Active dock tab and selected segmented pill use crisp white (`rgba(255, 255, 255, 0.94)`) with dark ink (`#111827`).
5. **Sheets & pop-overs (`[data-slot="sheet"]`, `[data-slot="menu"]`):** smoked frosted glass (`rgba(18, 22, 36, 0.72)` + `white 10%` top sheen, `blur(28 px) saturate(1.15)`, `1 px` top specular rim) so the aurora glows softly behind open sheets while form inputs (`white 8%` + `1 px` border `white 14%`) stay crisp.

### Calibrated glass tokens (Night Glass)

| Semantic role | Target value (Night Glass) | Where |
| --- | --- | --- |
| Primary / secondary ink (`ink`, `ink2`) | `#F4F7FF` · `rgba(232, 239, 255, 0.74)` | titles, main text, active controls |
| Muted / quietest ink (`ink3`, `ink4`) | `rgba(214, 224, 255, 0.50)` · `rgba(205, 218, 255, 0.34)` | captions, counts, completed times, chevrons |
| Line / checkbox stroke (`line`) | `rgba(220, 232, 255, 0.30)` | empty checkboxes, dashed "Add…" circle |
| Hairline divider / track | `rgba(255, 255, 255, 0.12)` · `rgba(255, 255, 255, 0.14)` | row dividers, inactive progress tracks |
| Sky background / fallback | `url("/frost-sky.webp")` (`brightness(0.62) saturate(0.72) contrast(1.12)`) · `#0A0D1A` | full-screen sky layer and iOS status-bar tint |
| Sky controls | `rgba(255, 255, 255, 0.14)` · `blur(16 px) saturate(1.1)` | header round buttons, past day circles, sky pills |
| Sky tiles (pull-down) | `linear-gradient(160deg, white 19%, white 13%, white 16%)` · `blur(16 px) saturate(1.15)` | Today, Projects, and Spheres pull-down tiles |
| Main panel | `linear-gradient(180deg, white 17%, white 12%)` · `blur(20 px) saturate(1.12)` | `[data-slot="panel"]`, `[data-panel]`, calendar scroll |
| Controls on panel | `rgba(255, 255, 255, 0.09)` · border `rgba(255, 255, 255, 0.16)` | filter pill, inbox, `+`, habit `− \| +` stepper |
| Selected pill / tab | `rgba(255, 255, 255, 0.94)` with `#111827` ink | active filter, active dock tab, primary sheet button |
| Bottom bar / timer pill | `white 24%→15%→20%` (`blur 16 px`) · `rgba(16, 20, 34, 0.52)` + `white 16%` | floating dock and active timer pill |
| Sheet / menu | `rgba(18, 22, 36, 0.72)` + `white 10%` (`blur 28 px`) · fields `white 8%` | bottom sheets, confirmations, pop-over menus |
| Specular crystal rim | `1 px` `mask-composite` gradient (`white 62% → 14% → 56%`) + `inset 0 1px 0.5px` | sky tiles, bottom dock, sheets, panel top edge |
| Fallback (no blur / reduce transparency) | `#1A2033` (panel/tiles) · `#222940` (dock/sheets/sky buttons) | `@supports not (backdrop-filter)` and `prefers-reduced-transparency: reduce` |

### Semantic accents, statuses, and data colors

| Token | Value | Where |
| --- | --- | --- |
| `accent` | `#7B5CFA` | focus outline, highlighted field |
| `danger`, `danger-soft`, `danger-fill` | `#A12C2C`, `#FBECEC`, `#B83232` | destructive actions ("Delete") |
| `late` | `#C2453A` | overdue deadlines, habit slip, Cancelled status |
| `st-done`, `-bg`, `-line` | `#2F9E5B`, `#E5F5EA`, `#9ED9B0` | project status "Completed" |
| `st-frozen`, `-bg`, `-line` | `#3E7BE0`, `#E8F0FD`, `#A9C4F5` | project status "Frozen" |
| `st-cancelled-bg`, `-line` | `#FCEBEA`, `#F2B3AE` | project status "Cancelled" (text uses `late`) |
| `st-closed`, `-bg`, `-line` | `ink2`, `chip`, `line` | project status "Closed" (neutral) |
| `sphere-1` … `sphere-10` | `#F08A3C` … `#9BCB3C` | current sphere/habit color palette (re-tuning for Night Glass in `#95`) |

A sphere, project, or habit's own color is **data** (`color` in the database), not styling, so it may be passed via `style={{ color: sphere.color }}` or `--glow-c`.

### Component rules & performance in Night Glass

- **Where:** Today, Projects, Spheres, All habits, Menu, detail screens (project, sphere, habit), and Sign-in.
- **Blur budget:** apply `backdrop-filter` only on large chrome surfaces (main panel, sky tiles, sky buttons, bottom bar, timer pill, sheets/menus), always writing `-webkit-backdrop-filter` **before** `backdrop-filter` for iOS Safari. Never put `backdrop-filter` on individual scrolling rows.
- **Tasks & notes:** borderless rows with hairline dividers; task notes sit inline beneath the title; running timers show a compact pulsing dot + elapsed time on the row while controls live in the floating timer pill.
- **Habits:** colored 22 px circular icon with subtle glow (no card border); segmented progress bar and compact paired `− | +` glass stepper for count/quantity habits.
- **Spheres:** glowing orb (`--glow-*`), hairline dividers, and a quiet right chevron (`›`).
- **Menu tiles:** active tiles use crisp white-frost directly over the sky (no outer panel); upcoming ("soon") tiles use recessed low-contrast glass (`white 5%`, thin dashed border `white 16%`, no shadow).

## Components

Shared building blocks live in `platform/src/components/ui/` and are previewed on `/design`. Build new screens from these primitives rather than creating duplicate markup.

| Component | File | Usage |
| --- | --- | --- |
| `Card` | `card.tsx` | `<Card>`; elevated tile/card via `<Card kind="task">` |
| `Button` | `button.tsx` | `variant`: `primary`, `ghost`, `danger`, `destructive` |
| `Round` | `button.tsx` | round icon button (`size="m"`, `size="sm"`; pressed via `aria-pressed` / `aria-expanded`) |
| `Pill` | `button.tsx` | pill action with text |
| `Segmented` | `segmented.tsx` | segmented control (`options`, `value`, `onChange`, `label`) |
| `Input`, `Textarea` | `field.tsx` | text inputs (minimum 16 px) |
| `AddButton` | `add-button.tsx` | "Add …" row with dashed circle (or custom `icon`) |
| `Sheet` | `sheet.tsx` | bottom sheet (`open`, `onOpenChange`, `title`, `actions`); closes by button, backdrop tap, Escape, or pull-down |
| `Menu` … | `menu.tsx` | pop-over menu (`MenuTrigger`, `MenuContent`, `MenuItem`, `MenuRadioGroup`, `MenuRadioItem`) |
| `confirm()` | `confirm.tsx` | `await confirm({ title, text, yes, danger })` → `boolean` |
| `toast()` | `toast.tsx` | brief bottom message (2.4 s) |
| `Notice` | `notice.tsx` | sticky top warning strip |

`<Toaster />` and `<ConfirmHost />` are mounted once at the root (`routes/__root.tsx`). Sheet and Menu use Radix primitives (via shadcn/ui) for keyboard and screen-reader accessibility; focus does not auto-jump into text fields on open so mobile keyboards do not pop up unexpectedly.

## Icons

UI icons live in `platform/src/components/icons/paths.ts`; expanded Lucide sphere/project icons live in `platform/src/components/icons/lucide.ts` (`#95`, appended to `ICON_GROUPS`). Spheres and projects share the same icon picker.

| Component | Usage |
| --- | --- |
| `Icon` | `<Icon name="plus" size={18} stroke={2} />`; default 20 px, stroke 1.8 (`UI_ICONS`) |
| `PickIcon` | sphere/project/module icon by data key (fallback: star; default 22 px) |
| `Glow` | glowing circle in a sphere or habit's color with a white icon (`size`: `l`, `m`, `s`) |
| `IconPick` | "Pick an icon" sheet (`ICON_GROUPS`) |

### shadcn/ui integration

New components come from shadcn/ui (`components.json`, `src/components/ui/`) and are adapted to Ursa tokens. Standard shadcn color names (`primary`, `muted`, `popover`, `destructive`, `border`, `ring`, …) map to our tokens in `app.css`. There is intentionally no `input` color token because `text-input` is the font-size token (use `border-line` / `bg-gray-soft`).

## When to use what (summary)

- A task and a habit share one borderless row base; a habit is distinguished by a **colored circular icon with a subtle glow plus a progress track/segments** (no card border).
- List items stay flat with hairline dividers; framed frosted containers are reserved for sky tiles, project cards, menu tiles, and the "Now" focus group.
- A pill is an action with text; a round button is an action with an icon.
- A sheet is for settings and editing; a pop-over is for a short action in place.

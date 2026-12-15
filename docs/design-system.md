# Ursa Design System

Approved by the owner on 2026-11-30 and moved to Tailwind in P3 (2026-12-06, #173). Purpose: nothing drifts from screen to screen, and a change of appearance ("make headings smaller") is made in one place and applies everywhere.

The values are **identical to the prototype's** (`app/css/base.css`); the automated test `platform/src/styles/tokens.test.ts` verifies this.

## Rule

- Text sizes, spacing, corner radii, button sizes, shadows and colors come **only from tokens**: Tailwind classes from the tables below (`text-body`, `p-sp-7`, `rounded-card`, `bg-card`, …) or `var(--…)` in CSS.
- Pixel numbers and `#RRGGBB` colors live **only** in `platform/src/styles/tokens.css`. Arbitrary values in classes (`p-[13px]`, `text-[#333]`) and in `style={…}` are errors. Square brackets may only compose a value from tokens (`w-[min(var(--app-width),100%)]`) or hold a unitless number (`leading-[1.4]`). Exceptions are 1 px and 2 px widths (borders, focus outline) and data that is not styling (a sphere color from the database).
- The automated test `platform/src/styles/no-raw-values.test.ts` enforces this: a pull request with raw pixel values or colors fails the checks.
- The default Tailwind scales are **disabled**: `p-4`, `text-lg`, `rounded-xl` and `bg-blue-500` simply do not exist.
- If you need a size or color that does not exist, do not invent one: ask the owner in a comment, then add a token to `tokens.css`, a utility to `app.css` and a row to this document.

## Where things live (`platform/`)

| File | Contents |
| --- | --- |
| `src/styles/tokens.css` | All values: `:root` and the themes `[data-skin=A/B/C/D]` |
| `src/styles/app.css` | Tailwind: which utilities point to which tokens; shared rules (`body`, fields, buttons) |
| `src/lib/utils.ts` | `cn(…)` joins classes and knows our names |
| `src/lib/skin.ts` | Themes: the list, the default theme, `applySkin` |
| `components.json` | shadcn/ui settings |
| `src/components/ui/` | Base components (P3.1): card, buttons, sheet, menu… See "Components" below |
| `src/components/shell/`, `src/styles/shell.css` | Shell (P5.1): bottom bar, "Idea or bug", pull-down; the application column and the section header (`data-slot="app"`, `"top"`) |
| `src/components/icons/` | Icons (P3.2): all prototype icons, glow in the sphere's color, the "Pick an icon" sheet. See "Icons" below |
| `/design` | A showcase page: all tokens in all three themes (after sign-in) |

Tailwind's style reset (preflight) is **not enabled**: the prototype had none, so browser margins of headings and paragraphs stay as they were there.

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
| `text-ui` | `--fs-ui` | 13 | buttons, chips, part-of-day headings, switches, bottom bar; the default size |
| `text-small` | `--fs-small` | 12 | captions, notices, secondary text |
| `text-tiny` | `--fs-tiny` | 11 | weekdays, time, small labels |

Exception: the digit inside the deadline ring has its own size, otherwise it does not fit (added by the project screen).

Weights: `font-light` 300 (the day-total number) · `font-normal` 400 · `font-medium` 500 (row titles in Theme D) · `font-semibold` 600 · `font-bold` 700 (screen & part-of-day titles in Theme D, with `-0.015em` tracking on screen/card titles to counter light-on-dark halation) · `font-extrabold` 800 (legacy Theme A headings).

The font is Manrope (`font-sans`, the default everywhere). It ships inside the application (the package `@fontsource-variable/manrope`), with no requests to external font services.

## Corner radii

| Class | Variable | px | Where |
| --- | --- | --- | --- |
| `rounded-xs` | `--r-xs` | 10 | small fields, labels |
| `rounded-sm` | `--r-s` | 14 | small buttons, segments |
| `rounded-md` | `--r-m` | 18 | buttons, pop-overs, banners, fields |
| `rounded-card` | `--r` | 24 | cards |
| `rounded-sheet` | `--r-l` | 28 | sheets |
| `rounded-pill` | `--r-pill` | 999 | everything fully round: pills, chips, the bottom bar, segmented switches |

## Spacing

The classes `p-`, `m-`, `gap-`, `w-`, `h-`, `size-`, `inset-` … take names from the scale: `p-sp-7`, `gap-sp-4`, `mt-sp-9`. Zero is `m-0`, `mt-0`.

`sp-1` 2 · `sp-2` 4 · `sp-3` 6 · `sp-4` 8 · `sp-5` 10 · `sp-6` 12 · `sp-7` 16 · `sp-8` 20 · `sp-9` 24 · `sp-10` 32

A value that is not in the scale is rounded to the nearest: 3 → 4, 5 → 6, 7 → 8, 9 → 8, 13 → 12, 14/15/17/18 → 16, 23 → 24, 27 → 24, 34 → 32.

## Round buttons

| Class | Variable | px | Where |
| --- | --- | --- | --- |
| `size-btn-l` | `--btn-l` | 48 | primary: gear, ↶, icons, the project icon |
| `size-btn-m` | `--btn-m` | 40 | smaller: in sheets, on parts of the day, color swatches |
| `size-btn-xl` | `--btn-xl` | 60 | picture picker |

Some circles have their own sizes: the dashed "Add" circle is 19 (`size-add-dot`); the checkbox circle `.chk` is 22 (added by the screen where it appears).

## Shadow

- `shadow-card` (`--sh`) on cards, pills and round buttons. Theme C has its own, softer, in the background's color.
- `shadow-lift` (`--sh` + `--sh-lift`) on a task, sphere or project card: slightly raised.
- `shadow-pop` (`--pop-sh`) on pop-over menus.

## Individual tokens

Prototype values that are outside the shared scale but live in `tokens.css` so that no raw pixels appear. Change them only in a separate task.

| Class | Variable | Value | Where |
| --- | --- | --- | --- |
| `h-nav-btn` | `--nav-btn` | 56 px | bottom-bar button; otherwise the bar shifts |
| `max-w-app-width` | `--app-width` | 440 px | width of the application column (centered on a large screen) |
| — | `--toast-lift` | 96 px | how far a toast sits above the bottom of the screen (above the bottom bar) |
| `bg-notice-bg`, `text-notice-ink` | `--notice-bg`, `--notice-ink` | `#FFF4E5`, `#7A4A10` | warning strip (for example "the cloud did not respond…") |
| `max-w-login-width`, `py-login-pad`, `size-login-icon`, `text-login-title`, `p-login-field-pad` | `--login-*` | 340, 28, 72, 22, 14 px | the sign-in page has its own look, as in the prototype (`server/login.html`) |
| `border-login-line`, `bg-login-field`, `text-login-error` | `--login-*` | `#D9DDE2`, `#FBFBFC`, `#B3261E` | field and error on the sign-in page |
| `font-login` | `--login-font` | Manrope without loading | the prototype's sign-in page does not load the font, so a phone shows the system font there |
| `ease-soft` | `--ease` | `cubic-bezier(.3,.7,.2,1)` | the prototype's easing: sheet, day strips |
| `bg-scrim` | `--scrim` | black 28% | dimming under a sheet |
| `bg-photo-scrim` | `--photo-scrim` | black 86% | backdrop when viewing a project photo full size (P5.11) |
| `max-h-sheet` | `--sheet-max-h` | 88% of screen height | the tallest sheet |
| `w-grab-w`, `h-grab-h`, `rounded-grab` | `--grab-*` | 40 × 5, radius 3 px | the sheet's grab handle |
| `w-menu-w`, `w-menu-w-s` | `--menu-w`, `--menu-w-s` | 270, 250 px | pop-overs: near the header and inside a sheet |
| `size-add-dot` | `--add-dot` | 19 px | the dashed "Add …" circle |
| `glow`, `glow-m`, `glow-s` | `--glow-l`, `--glow-m`, `--glow-s`, `--glow-inset`, `--glow-inner` | halo 22 / 14 / 10 px, inner light 10 px of warm white 45% | the glowing sphere icon (`glow()` in the prototype); the color comes from sphere data through `--glow-c` |
| — | `--app-pad-bottom`, `--dock-w`, `--nav-line`, `--nav-sh`, `--nav-glass`, `--nav-label-w`, `--enter-shift` | 120, 400 px; white line 60%; bar shadow; blur 24 px; label up to 120 px; shift 4 px | shell (P5.1): padding under the bar, bar width, frosted glass, section entrance |
| — | `--daybar-w`, `--daybar-h`, `--daybar-r`, `--daybar-inset`, `--daybar-ms`, `--daypop-ms` | 18×4, radius 2, inset 2 px; 0.38 s / 0.42 s | day strip (P5.3): the underline beneath the selected day and the circle pulse |
| — | `--task-ring`, `--meta-dot`, `--tnote-sh`, `--task-note-sh` | ring = `--chk` 22 px; sphere dot = `--sp-4` 8 px; note shadows | task card on Today (P5.4) |
| — | `--sw-w`, `--sw-h`, `--sw-knob`, `--sw-inset`, `--sw-shift`, `--sw-knob-sh`, `--theme-mini-h` | switch 46×28, knob 22, shift 18, inset 3; theme sample 110 px | settings sheet (P5.13): `.toggle` / `.sw` / `.mini` |
| — | `--hm-w`, `--sphere-chip-dot` | 52 px; 10 px | task sheet (P5.5): hour/minute fields, the sphere dot in a chip |
| `bg-seg-on` | `--seg-on` | `card`, in theme B `chip` | the selected segment of a switch |
| — | `--sheet-task-*` | in B and C `#FAFAFB` and a stronger shadow | the task card inside a sheet (a rule in `app.css`) |
| — | `--pjcover-h` | 180 px | cover on the project screen (P5.9); in the settings sheet the cover is `--pcover-h` 120 px |
| `size-ms-more`, `w-mspop-w`, `w-mscard-w` | `--ms-more`, `--mspop-w`, `--mscard-w` | 30, 220, 240 px | the "…" button, menu and card of project milestones (P5.10) |
| `mt-mspop-offset-y`, `translate-x-mspop-offset-x` | `--mspop-offset-y`, `--mspop-offset-x` | 1, 2 px | alignment of the "…" menu relative to a milestone row, as in the prototype (P5.10) |

## Colors (#113, #166)

Grays and accents are computed **per theme**. In theme C they are tinted with the lilac-blue of the background (by color itself, not by transparency); in A and B they are as before. The class is `bg-…`, `text-…` or `border-…` plus the color name: `bg-card`, `text-ink2`, `border-line`.

| Color | A and B | C | Where |
| --- | --- | --- | --- |
| `ink`, `ink2`, `ink3` | `#121416`, `#596069`, `#979EA7` | `ink2` `#5B6080`, `ink3` `#9A9FBE` | text: primary, secondary, muted |
| `ink4` | `#A7ADB5` | `#A9AEC6` | quietest text: the note on a completed task, an inactive button |
| `line` | `#B2B7BE` | `#B3B7CD` | thin lines, borders of empty checkboxes, dim icons |
| `soft`, `chip` | gray plates | gray plates with a tint | circles, chips, soft backdrops |
| `gray-soft` | `#F3F5F7` | `#E0E2ED` | input fields, "ghost" buttons, segmented switches |
| `sel` | `#646B75` | `#666B84` | selected chips and buttons |
| `sel-strong` | `#535961` | `#545A72` | "today" in the day strip, switched-on toggles, the primary button, check marks, the color-selection ring |
| `accent` | `#7B5CFA` | same | focus outline, a highlighted field |
| `white` | `#FFFFFF` | same | text on dark (toast, primary button) |
| `danger`, `danger-soft`, `danger-fill` | `#A12C2C`, `#FBECEC`, `#B83232` | same | "Delete": text, background, fill |
| `late` | `#C2453A` | same | overdue, habit slip, the status "Cancelled" |
| `st-done`, `-bg`, `-line` | `#2F9E5B`, `#E5F5EA`, `#9ED9B0` | same | project status "Completed": text, background, border |
| `st-frozen`, `-bg`, `-line` | `#3E7BE0`, `#E8F0FD`, `#A9C4F5` | same | project status "Frozen" |
| `st-cancelled-bg`, `-line` | `#FCEBEA`, `#F2B3AE` | same | project status "Cancelled" (the text color is `late`) |
| `st-closed`, `-bg`, `-line` | as `ink2`, `chip`, `line` | as `ink2`, `chip`, `line` | project status "Closed" (#76): gray themes, no colors of its own |
| `sphere-1` … `sphere-10` | `#F08A3C` … `#9BCB3C` | same | palette for choosing a sphere color |

The color of a sphere, project or habit itself is **data** (the `color` field in the database), not styling, so it may be set with `style={{ color: sphere.color }}`.

### Themes

| | `note` | background (`bg-app`) | `card` | `edge` | `soft` |
| --- | --- | --- | --- | --- | --- |
| A | `#F5F6F8` | `#FBFBFC` | `#EEF0F3` | none | `#E2E4E6` |
| B (disabled; D is built on it) | `#FBFBFC` | `#F6F7F8` | `#FFFFFF` | none | `#ECEFF2` |
| C (disabled) | `#F2F3F9` | lilac-blue gradient | `#FCFDFE` | `#FFFFFF` | `#DCDEEB` |
| D "Night Glass" (default, updated 2026-12-15) | inline row note | night aurora sky (`public/frost-sky.webp`, fallback `#0D1636`) | dark frosted glass panel & sky tiles | `white 16–22%` specular hairlines | `white 9%` |

- The screen background is the utility `bg-app` (in theme C a gradient, not a color).
- The theme is the `data-skin` attribute on `<html>`. The server reads it from settings (`settings.theme`) and serves the page already in the right theme, so nothing flickers on load. To switch on the fly use `applySkin("A")`; to persist the choice use the Settings screen (P5.13).
- Settings offers only A and D (owner decision of 2026-12-13). A saved B or C is shown as D.
- `data-skin` can be set on any block, and that theme applies inside it (this is how the `/design` page works).
- The sign-in page is always in theme B colors, as in the prototype.
- Two theme-specific detail adjustments from the prototype are tokens: in theme B the selected segment is `chip` (`--seg-on`); in themes B and C a task card inside a sheet is `#FAFAFB` with a stronger shadow (`--sheet-task-*`).
- Grays and the shadow (`ink2`…`sel-strong`, `--sh`) are written in every theme, so a block with `data-skin` shows its own theme even if the page uses another.

### Theme D "Night Glass" (updated 2026-12-15)

Theme D pairs the night aurora sky (`public/frost-sky.webp`, fallback `#0D1636`) with **dark frosted glass** surfaces and a dedicated light-on-dark glass ink scale. This replaces the earlier light-frost Variant 2 (2026-12-13), which inherited Theme B's light-mode grays over translucent white glass and lost contrast over bright aurora streaks. All surfaces and inks are defined through semantic glass tokens so a paired **light-glass theme** over a daytime sky can be added later by swapping only the token palette and sky image.

> **Migration note:** `src/styles/tokens.css` and `src/styles/theme-d.css` still hold the earlier light-frost Variant 2 values until the dedicated Theme D styling task migrates them to the Night Glass specification below.

#### 5-tier frosted glass elevation ladder

Avoid nested card-in-card borders ("Russian-doll" framing). Theme D uses **clean smoked-crystal frosted glass** — translucent **white frost (`white 12–24%`) without dark navy pigment**, so glass surfaces gently *lighten* the dark sky into luminous silver-slate rather than sinking into it. Pair crisp optical blur (`blur(16–20 px) saturate(1.12–1.25)`) with a **razor-thin `1 px` directional beveled white specular rim** (`mask-composite` gradient border + crisp `inset 0 1px 0.5px`). Avoid heavy dark-blue tints and avoid large blurry white top inner-shadow bands ("cloudy pillows"). Calm `frost-sky.webp` slightly (`brightness(0.62) saturate(0.72) contrast(1.12)`) so bright cobalt deepens into cosmic charcoal-indigo while emerald and violet aurora still glow softly through the glass.

1. **Sky & sky controls (`[data-slot="sky"]`):** sits directly over the full-screen fixed aurora image (`::before` on `data-slot="app"`). White text (`#FFFFFF`), translucent white-frost round buttons (`white 14%`, `blur(16 px) saturate(1.1)`, `1 px` specular rim).
2. **Sky tiles (Day summary pull-down, Balance wheel & Stars pull-down):** pure translucent white frost (`linear-gradient(160deg, white 19%, white 13%, white 16%)`, `blur(16 px) saturate(1.15)`, `1 px` directional crystal rim, crisp `inset 0 1px 0.5px`) directly over the sky — never opaque Theme-B white cards.
3. **Main panel (`[data-slot="panel"]`, `[data-panel]`):** a single full-width white-frost sheet (`linear-gradient(180deg, white 17%, white 12%)`, `blur(20 px) saturate(1.12)`, `1 px` top specular rim `inset 0 1px 0.5px`). On phone widths, omit left and right borders to avoid bright vertical edge seams; on wide desktop viewports (`> 440 px`), float the panel cleanly with rounded corners on all sides.
   - **Inside the panel:** tasks, habits and spheres are borderless rows separated by hairline dividers (`white 12–13%`) aligned with the row text. A subtle translucent container (`white 9%`) is reserved for the "Now" focus group and standalone card grids (Projects, Menu). Dragged rows lift into denser frosted glass with `--pop-sh`.
4. **Floating dock & timer pill (`[data-slot="nav"]`, timer pill):** bright crystal frost (`linear-gradient(160deg, white 24%, white 15%, white 20%)`, `blur(16 px) saturate(1.25)`, `1 px` directional crystal rim, elevated shadow) for the bottom bar; slightly denser smoked crystal (`rgba(16, 20, 34, 0.52)` with `white 16%` sheen) for the active timer pill so running controls read instantly over scrolling rows. Selected dock tab and active segmented pill use crisp luminous white (`rgba(255, 255, 255, 0.94)`) with dark ink (`#111827`).
5. **Sheets & pop-overs (`[data-slot="sheet"]`, `[data-slot="menu"]`):** smoked frosted glass (`rgba(18, 22, 36, 0.72)` with `white 10%` top sheen, `blur(28 px) saturate(1.15)`, `1 px` top specular rim) — translucent enough that the aurora glows subtly through open sheets while keeping form text razor-sharp. Input fields and unselected chips use subtly lifted surfaces (`white 8%` with `1 px` border `white 14%`).

#### Calibrated glass tokens (Night Glass)

| Semantic role | Target value (Night Glass) | Where |
| --- | --- | --- |
| Primary / secondary ink | `#F4F7FF` · `rgba(232, 239, 255, 0.74)` | titles, main text, active controls |
| Muted / quietest ink | `rgba(214, 224, 255, 0.50)` · `rgba(205, 218, 255, 0.34)` | captions, counts, completed times, chevrons |
| Line / checkbox stroke | `rgba(220, 232, 255, 0.30)` | empty checkboxes, dashed "Add…" circle |
| Hairline divider / track | `rgba(255, 255, 255, 0.12)` · `rgba(255, 255, 255, 0.14)` | row dividers, inactive progress tracks |
| Sky background / fallback | `url("/frost-sky.webp")` (`brightness(0.62) saturate(0.72) contrast(1.12)`) · `#0A0D1A` | full-screen sky layer and iOS status-bar tint |
| Sky controls | `rgba(255, 255, 255, 0.14)` · `blur(16 px) saturate(1.1)` | header round buttons, past day circles, sky pills |
| Sky tiles (pull-down) | `linear-gradient(160deg, white 19%, white 13%, white 16%)` · `blur(16 px) saturate(1.15)` | day summary tiles, Stars constellation & wheel |
| Main panel | `linear-gradient(180deg, white 17%, white 12%)` · `blur(20 px) saturate(1.12)` | `[data-slot="panel"]`, `[data-panel]`, calendar scroll |
| Controls on panel | `rgba(255, 255, 255, 0.09)` · border `rgba(255, 255, 255, 0.16)` | filter pill, inbox, `+`, habit `− \| +` stepper |
| Selected pill / tab | `rgba(255, 255, 255, 0.94)` with `#111827` ink | active filter, active bottom-bar tab, primary sheet button |
| Bottom bar / timer pill | `white 24%→15%→20%` (`blur 16 px`) · `rgba(16, 20, 34, 0.52)` + `white 16%` | floating dock and active timer pill |
| Sheet / menu | `rgba(18, 22, 36, 0.72)` + `white 10%` (`blur 28 px`) · fields `white 8%` | bottom sheets, confirmations, pop-over menus |
| Specular crystal rim | `1 px` `mask-composite` gradient (`white 62% → 14% → 56%`) + `inset 0 1px 0.5px` | sky tiles, bottom dock, sheets, panel top edge |
| Fallback (no blur / reduce transparency) | `#1A2033` (panel/tiles) · `#222940` (dock/sheets/sky buttons) | `@supports not (backdrop-filter)` and `prefers-reduced-transparency: reduce` |

#### Component rules & performance in Theme D

- **Where:** Today, Projects, Spheres, All habits, Menu, and detail screens (project, sphere, habit); Diary and Sign-in follow the same sky-and-glass framing when updated.
- **Blur budget:** apply `backdrop-filter` only on large chrome surfaces (main panel, sky tiles, sky buttons, bottom bar, timer pill, sheets/menus), always writing `-webkit-backdrop-filter` **before** `backdrop-filter` for iOS Safari. Individual rows have no blur so long lists and dragging stay smooth.
- **Tasks & notes:** borderless rows with hairline dividers; task note sits inline beneath the title; running timer shows a compact pulsing dot + elapsed time badge on the row, while Pause and quick-complete (`✓`) live in the floating timer pill.
- **Habits:** colored 22 px circular icon with a subtle matching glow (no card outline); segmented progress bar and compact paired `− | +` glass stepper pill for count/quantity habits.
- **Spheres:** glowing icon (`--glow-*`), hairline row dividers, and a quiet right chevron (`›`).
- **Menu "soon" tiles:** recessed low-contrast glass (`white 5%`, thin dashed border `white 16%`, no shadow).

## Components (P3.1)

The building blocks of all screens. They live in `platform/src/components/ui/` and look identical to the prototype (verified by measurement in all three themes). Samples are on the `/design` page. Build a new screen from them instead of drawing it again.

| Component | File | Prototype | Usage |
| --- | --- | --- | --- |
| `Card` | `card.tsx` | `.card` | `<Card>`; a task, sphere or project card is `<Card kind="task">` |
| `Button` | `button.tsx` | `.btn` | `variant`: `primary`, `ghost`, `danger` ("Delete"), `destructive` (red fill) |
| `Round` | `button.tsx` | `.round`, `.parthead .round`, `.round.sm` | a round icon button; `size="m"` on parts of the day (`--soft`); `size="sm"` in sheets (`--gray-soft`); pressed state via `aria-pressed` / `aria-expanded` |
| `Pill` | `button.tsx` | `.pill` | a pill: an action with text |
| `Segmented` | `segmented.tsx` | `.seg` | "All / Tasks / Habits": `options`, `value`, `onChange`, `label` |
| `Input`, `Textarea` | `field.tsx` | `.field` | input field and note; text 16 px |
| `AddButton` | `add-button.tsx` | `.add` | "Add …" with a dashed circle; `icon` replaces the circle with an icon |
| `Sheet` | `sheet.tsx` | `.sheet` | a bottom sheet: `open`, `onOpenChange`, `title`, `actions` (header buttons). Closes by "Close", a tap outside, Escape, or pulling down |
| `Menu` … | `menu.tsx` | `.modepop`, `.pop` | a pop-over: `Menu` → `MenuTrigger` + `MenuContent` (`size="m"` 270 px, `"s"` 250 px) → `MenuItem` (`danger`) or `MenuRadioGroup` + `MenuRadioItem` (the selected one is bold with a check mark) |
| `confirm()` | `confirm.tsx` | `askConfirm()` | `await confirm({ title, text, yes, danger })` → `true` / `false`. The screen closes its own sheet before asking |
| `toast()` | `toast.tsx` | `toast()` | a short message at the bottom for 2.4 seconds |
| `Notice` | `notice.tsx` | `.notice` | a warning strip at the top, sticky on scroll |

`<Toaster />` and `<ConfirmHost />` are mounted once at the root (`routes/__root.tsx`).

The sheet and the menu are built on Radix (as in shadcn/ui), so keyboard and screen-reader access works by itself. Focus does not jump to a field when a sheet opens, otherwise the keyboard would pop up on a phone.

## Icons (P3.2)

All prototype icons are identical to it (SVG 24×24, the same strokes) and live in `platform/src/components/icons/`. The SVG strings are in `paths.ts`, and an automated test compares them with `app/js`. New icons for spheres and projects (#95) come from the Lucide library and are in `lucide.ts` (the source and the license are at the top of the file). They are appended to the end of the same groups of the "Pick an icon" sheet (`ICON_GROUPS`; the prototype's groups are unchanged in `PROTO_ICON_GROUPS`). A sphere picks an icon with the same sheet as a project. New sphere colors wait for the owner's selection (#95).

| Component | Prototype | Usage |
| --- | --- | --- |
| `Icon` | `svgOf()`, `GIC` and icons from markup | `<Icon name="plus" size={18} stroke={2} />`; the default is 20 px with a 1.8 stroke. Names are `UI_ICONS` in `paths.ts`, all visible on `/design` |
| `PickIcon` | `icSvg()` | the icon of a sphere or project by the key in data (`icon`); an unknown key shows a star; the default is 22 px |
| `Glow` | `glow()` | a glowing circle in the sphere's color with a white icon: `color` (from data), `icon`, `size`: `l` in the sphere list, `m` in the sphere set, `s` a group on Today |
| `IconPick` | `#iconPick` | the "Pick an icon" sheet: `open`, `onOpenChange`, `value`, `onPick`; groups are `ICON_GROUPS` |

### shadcn/ui

New components come from shadcn/ui (`components.json`, folder `src/components/ui`) and are reworked to these tokens. The color names that shadcn components expect (`primary`, `muted`, `popover`, `destructive`, `border`, `ring` …) already point to our colors; see the end of `@theme` in `app.css`. There is deliberately no `input` color, because `text-input` is the field size. In components, change `border-input` / `bg-input` to `border-line` / `bg-gray-soft`.

## When to use what (summary)

- A task and a habit share one row/card base; a habit is distinguished by a **colored outline** in Theme A (2026-11-30) and by a **colored circular icon with a subtle glow plus a progress track/segments** (without a card border) in Theme D (2026-12-15).
- In Theme D, list items stay flat with hairline dividers; framed containers are reserved for sky tiles, project cards, menu tiles, and the "Now" focus group.
- A pill is an action with text; a round button is an action with an icon.
- A sheet is for settings and editing; a pop-over is for a short action in place.

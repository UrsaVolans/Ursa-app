# Ursa Design System

> **About this document**
> Engineering appendix to [design-spec.md](design-spec.md): token rules, typography/spacing scales, active Wave 1 theme architecture, shared UI components, and icons.
> **Single source of truth for exact values:** `platform/src/styles/tokens.css` (do not duplicate raw HEX palettes here; the frozen reference keeps its own). The document describes the current application; the only exception is the frozen [Wave 1 approved reference](#wave-1-approved-reference) at the end, two mockups approved before the rollout. What changed since is in [Wave 1 as shipped](#wave-1-as-shipped). Retired Themes A–C and Night Glass notes live in [archive/retired-specs.md](archive/retired-specs.md).

Purpose: nothing drifts from screen to screen, and a change of appearance ("make headings smaller") is made in one place and applies everywhere. `platform/src/styles/tokens.test.ts` checks the sphere palette and token naming rules.

## Rule

- Text sizes, spacing, corner radii, button sizes, shadows and colors come **only from tokens**: Tailwind classes from the tables below (`text-body`, `p-sp-7`, `rounded-card`, `bg-card`, …) or `var(--…)` in CSS.
- Pixel numbers and `#RRGGBB` colors live **only** in `platform/src/styles/tokens.css`. Arbitrary values in classes (`p-[13px]`, `text-[#333]`) and in `style={…}` are errors. Square brackets may only compose a value from tokens (`w-[min(var(--app-width),100%)]`) or hold a unitless number (`leading-[1.4]`). Exceptions are `0px`, `1px` and `2px` widths (borders, focus outline) and data that is not styling (a sphere or habit color from the database).
- Automated tests enforce these rules in CI: `platform/src/styles/no-raw-values.test.ts`, `platform/src/styles/tokens.test.ts`, and `platform/src/styles/blur-order.test.ts`.
- The default Tailwind scales are **disabled**: `p-4`, `text-lg`, `rounded-xl` and `bg-blue-500` do not exist.
- If a size or color does not exist yet, do not invent a raw value: decide with the owner, then add a token to `tokens.css`, a utility to `app.css`, and a row to this document.

## Where things live (`platform/`)

| File | Contents |
| --- | --- |
| `src/styles/tokens.css` | All token values: **Frosted Light** (`:root` / `[data-skin="frosted"]`, default) and **Celestial Atlas** (`[data-skin="atlas"]`) |
| `src/styles/theme-d.css` | Shared sky, panel, dock, sheet, and surface layout rules consumed by both Wave 1 themes |
| `src/styles/app.css` | Tailwind `@theme` mappings and shared rules (`body`, fields, buttons) |
| `src/styles/motion.css`, `sky-art.css`, `today-skin.css`, `day-summary.css`, `projects-skin.css`, `spheres-skin.css` | Shared micro-interactions, per-screen sky artwork behind the panel, and Wave 1 visual layers for Today, Projects, and Spheres |
| `src/lib/utils.ts` | `cn(…)` joins classes and knows our token utilities |
| `src/lib/skin.ts` | Theme entry point: `frosted` (default) and `atlas`, plus per-device `cloudShadow` preference; legacy stored values (A–D) resolve to `frosted` |
| `components.json` | shadcn/ui settings |
| `src/components/ui/` | Base components: card, buttons, sheet, menu, confirm, toast, notice |
| `src/components/shell/`, `src/styles/shell.css` | Shell: bottom bar, quick-add button and sheet (`quick-add-sheet`), pull-down, timer pill (`timer`), sky artwork (`sky-art`, masks from `public/art/*.svg`), app column (`data-slot="app"`, `"top"`) |
| `src/components/feedback/` | "Idea or bug" feedback sheet (opened from Menu) |
| `src/components/icons/` | Icons: UI icons, Lucide sphere/project icons, glowing sphere orb, "Pick an icon" sheet |
| `/design` | Showcase page displaying tokens, components, and icons (after sign-in) |

Tailwind's style reset (preflight) is **not enabled** so existing heading and paragraph margins remain predictable.

## Text

Optical scale calibrated for Manrope on 390 px screens (keeping `input` at `16 px` to prevent iOS Safari zoom and `tiny` at `11 px` for legibility):

| Class | Variable | px | Where |
| --- | --- | --- | --- |
| `text-display` | `--fs-display` | 44 | the large day-total number |
| `text-hero` | `--fs-hero` | 38 | the title of Today and Projects |
| `text-title` | `--fs-title` | 24 | screen title (Spheres, Menu) |
| `text-h2` | `--fs-h2` | 18 | sheet and dialog titles, years, project screen title |
| `text-h3` | `--fs-h3` | 16 | project card titles, section card titles |
| `text-input` | `--fs-input` | 16 | input fields — **never below 16**, otherwise iPhone zooms the screen |
| `text-body` | `--fs-body` | 14 | tasks, habits, spheres, "Add…", main text |
| `text-ui` | `--fs-ui` | 13 | buttons, chips, part-of-day headings, switches, bottom bar; default size |
| `text-small` | `--fs-small` | 12 | captions, notices, secondary text |
| `text-tiny` | `--fs-tiny` | 11 | weekdays, time, small labels |

Exception: the digit inside the deadline ring has its own size so it fits cleanly inside the ring.

Weights: `font-light` 300 (day title, day-total number) · `font-normal` 400 · `font-medium` 500 (row titles) · `font-semibold` 600 · `font-bold` 700 (screen and part-of-day titles, with `--tracking-title` `-0.015em` to keep headings crisp).

- **Default / Frosted Light:** Manrope (`--font`, bundled locally via `@fontsource-variable/manrope` with no external font requests) for body, display, and numerals.
- **Celestial Atlas:** keeps the same size scale and `>= 16 px` input floor while overriding `--font-display` (serif display titles, Georgia) and `--font-num` (lining numerals, Baskerville) in `tokens.css`.

## Corner radii

| Class | Variable | px | Where |
| --- | --- | --- | --- |
| `rounded-xs` | `--r-xs` | 10 | small fields, labels |
| `rounded-sm` | `--r-s` | 14 | small buttons, segments |
| `rounded-md` | `--r-m` | 18 | buttons, pop-overs, notices, fields |
| `rounded-card` | `--r` | 24 | cards, sky tiles, menu tiles |
| `rounded-sheet` | `--r-l` | 28 | panels and sheets |
| `rounded-pill` | `--r-pill` | 999 | pills, chips, bottom bar, segmented switches |

Celestial Atlas overrides panel rounding via `--r-atlas-panel` inside `tokens.css`.

## Spacing

The classes `p-`, `m-`, `gap-`, `w-`, `h-`, `size-`, `inset-` … use names from the spacing scale (`p-sp-7`, `gap-sp-4`, `mt-sp-9`; zero is `m-0`, `mt-0`):

`sp-1` 2 · `sp-2` 4 · `sp-3` 6 · `sp-4` 8 · `sp-5` 10 · `sp-6` 12 · `sp-7` 16 · `sp-8` 20 · `sp-9` 24 · `sp-10` 32

Values outside the scale round to the nearest token (3 → 4, 5 → 6, 7 → 8, 9 → 8, 13 → 12, 14–18 → 16, 23/27 → 24, 34 → 32).

## Round buttons

| Class | Variable | px | Where |
| --- | --- | --- | --- |
| `size-btn-l` | `--btn-l` | 48 | primary: settings gear, `↶ Today`, project icon, quick-add button |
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
| `max-w-app-width` | `--app-width` | 440 px | width of the application column (centered on wide screens) |
| — | `--toast-lift` | 76 px | toast offset above the bottom bar |
| `bg-notice-bg`, `text-notice-ink` | `--notice-bg`, `--notice-ink` | token-defined | warning notice strip |
| `max-w-login-width`, `py-login-pad`, `size-login-icon`, `text-login-title`, `p-login-field-pad` | `--login-*` | 340, 28, 72, 22, 14 px | sign-in page layout |
| `ease-soft` | `--ease` | `cubic-bezier(.3,.7,.2,1)` | sheets and day/year strips |
| `bg-scrim` | `--scrim` | token-defined | sheet backdrop dimming |
| `bg-photo-scrim` | `--photo-scrim` | token-defined | full-screen photo viewer backdrop |
| `max-h-sheet` | `--sheet-max-h` | 88% of screen height | maximum sheet height |
| `w-grab-w`, `h-grab-h`, `rounded-grab` | `--grab-*` | 40 × 5, radius 3 px | sheet drag handle |
| `w-menu-w`, `w-menu-w-s` | `--menu-w`, `--menu-w-s` | 270, 250 px | header and in-sheet pop-over menus |
| `size-add-dot` | `--add-dot` | 19 px | dashed "Add …" circle |
| `glow`, `glow-m`, `glow-s` | `--glow-l`, `--glow-m`, `--glow-s`, `--glow-inset`, `--glow-inner` | halo 22 / 14 / 10 px | glowing sphere/habit orb; color comes from data via `--glow-c` |
| — | `--dock-h`, `--dock-btn`, `--dock-fade-h`, `--app-pad-bottom`, `--enter-shift` | 64, 42, 32, 104, 4 px | bottom bar: height above the safe area, quick-add button, dissolve above the bar; content padding; section enter shift |
| — | `--dock-bg`, `--dock-line`, `--dock-ink`, `--dock-on`, `--dock-on-glow`, `--dock-fade` | token-defined | bottom bar: fill, hairline, label, active label and glow, dissolve |
| — | `--daybar-w`, `--daybar-h`, `--daybar-r`, `--daybar-inset`, `--daybar-ms`, `--daypop-ms` | 18 × 4, radius 2, inset 2 px; 0.38 s / 0.42 s | day strip active underline and pulse |
| — | `--task-ring`, `--meta-dot` | ring 22 px; sphere dot 8 px | task row geometry |
| — | `--sw-w`, `--sw-h`, `--sw-knob`, `--sw-inset`, `--sw-shift`, `--sw-knob-sh` | switch 46 × 28, knob 22, shift 18, inset 3 | toggle switch |
| — | `--hm-w`, `--sphere-chip-dot` | 52 px; 10 px | hour/minute fields, sphere chip dot |
| — | `--pjcover-h`, `--pcover-h` | 180 px / 120 px | project screen cover / settings cover |
| `size-ms-more`, `w-mspop-w`, `w-mscard-w` | `--ms-more`, `--mspop-w`, `--mscard-w` | 30, 220, 240 px | milestone row actions and cards |

## Active Themes — Wave 1

Both active themes consume the same semantic tokens in `platform/src/styles/tokens.css`, switched via `data-skin` on `<html>` (managed by `platform/src/lib/skin.ts`). Exact color, shadow, and opacity values live **only** in `tokens.css`.

### Frosted Light (`frosted`, default)

- **Character:** light northern mist glass ("Quiet Air") over the fixed sky layer, combining **Window Light**, **Pearl Edge** specular rims, and an optional slow **Cloud Shadow** drift controlled per device via `data-cloud="on|off"` (Settings → Cloud shadow).
- **Blur budget:** `backdrop-filter` is allowed only on major chrome surfaces (`[data-slot="panel"]`, sky tiles, sky buttons, timer pill, sheets, and menus), **never on individual scrolling list rows**. Always declare `-webkit-backdrop-filter` **before** `backdrop-filter` for iOS Safari (`blur-order.test.ts` checks this).
- **Fallbacks:** every translucent surface has a solid fallback under `@supports not (backdrop-filter)` and `prefers-reduced-transparency: reduce`. Ambient motion (including Cloud Shadow drift) disables cleanly under `prefers-reduced-motion: reduce`.

### Celestial Atlas (`atlas`)

- **Character:** opaque ink-navy chart paper with brass gold rules, engraved seal accents, Georgia display serif titles, Baskerville lining numerals, and **zero `backdrop-blur`**.
- **Surface framing:** keeps the same `[data-slot="sky"]`, `[data-slot="panel"]`, dock, and sheet hierarchy as Frosted Light while swapping tokens and typography for crisp paper contrast.

### Sky artwork

- `platform/src/components/shell/sky-art.tsx` (`src/styles/sky-art.css`) renders per-screen artwork from `platform/public/art/` behind the panel:
  - Frosted Light: a still picture per screen (`frosted-landscape.webp`, `frosted-lake-projects.webp`, `frosted-lake-spheres.webp`) and shore masks (`frosted-treeline.svg`, `frosted-shore.svg`). Aurora, plants and lights are never painted into a picture: they are canvases in `sky-life.tsx`, with the motion maths in `src/lib/sky-scene.ts` and colors in the `--life-*` tokens.
  - Celestial Atlas: `atlas-astrolabe.svg`, `atlas-bear.svg`, `atlas-stars.svg`, `atlas-swift.svg`.
- All pieces of a screen are placed from its waterline (`--art-horizon`, `--art-projects-horizon`, `--art-spheres-horizon`) in `--art-unit`, 1/390 of the column.
- **Motion budget of living layers:** aurora about 12 frames per second at a third of the resolution, lights about 20, plants redrawn only while they move; full frame rate only while the nearest stem settles.

### Semantic token categories and data colors

Exact values are defined once in `platform/src/styles/tokens.css` (and checked by `tokens.test.ts`):

- **Text & strokes:** `--ink`, `--ink2`, `--ink3`, `--ink4`, `--line`, `--sel-ink`, `--sel-ink-muted`.
- **Surfaces & elevation:** `--bg`, `--card`, `--edge`, `--note`, `--soft`, `--chip`, `--gray-soft`, `--field-edge`, `--field-focus`, `--sel`, `--sel-strong`, `--seg-on`, `--seg-ink`, `--seg-sh`, `--seg-r`, `--seg-thumb-r`, `--chip-on-*`, `--sheet-task-*`, plus shadow tokens (`--sh`, `--sh-lift`, `--pop-sh`, `--drag-sh`).
- **Semantic accents & statuses:** `--accent`, `--warn`, `--danger`, `--danger-soft`, `--danger-fill`, `--late`, `--st-done*`, `--st-frozen*`, `--st-cancelled*`, `--st-closed*`.
- **Data colors (`--sphere-1` … `--sphere-10`):** synced with `platform/src/lib/spheres.ts`. A sphere, project, or habit's own color is **data** from the database, not styling, so it may be passed via `style={{ color: sphere.color }}` or `--glow-c`.

### Component surface rules

- **Tasks & notes:** borderless rows on the main panel separated by hairline dividers; task notes unfold inline beneath the title; running timers show a compact badge on the row while full controls live in the floating timer pill.
- **Habits:** colored circular icon with subtle glow (no card border), a single weekly progress bar under the row (today highlighted), and a compact paired `− | +` stepper pill for count/quantity habits.
- **Spheres:** theme-adapted icon orb/seal (`--glow-*` halo in Frosted Light, engraved relief seal in Celestial Atlas), hairline dividers, and a quiet right chevron (`›`).
- **Menu tiles:** active tiles use crisp elevated surfaces directly over the sky (no outer panel); upcoming (`soon`) tiles use recessed low-contrast tiles with a thin dashed border and no shadow.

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

UI icons live in `platform/src/components/icons/paths.ts`; expanded Lucide sphere/project icons live in `platform/src/components/icons/lucide.ts` (appended to `ICON_GROUPS`). Spheres and projects share the same icon picker.

| Component | Usage |
| --- | --- |
| `Icon` | `<Icon name="plus" size={18} stroke={2} />`; default 20 px, stroke 1.8 (`UI_ICONS`) |
| `PickIcon` | sphere/project/module icon by data key (fallback: star; default 22 px) |
| `Glow` | glowing circle in a sphere or habit's color with a white icon (`size`: `l`, `m`, `s`) |
| `IconPick` | "Pick an icon" sheet (`ICON_GROUPS`) |

### shadcn/ui integration

New components come from shadcn/ui (`components.json`, `src/components/ui/`) and are adapted to Ursa tokens. Standard shadcn color names (`primary`, `muted`, `popover`, `destructive`, `border`, `ring`, …) map to our tokens in `app.css`. There is intentionally no `input` color token because `text-input` is the font-size token (use `border-line` / `bg-gray-soft`).

## When to use what (summary)

- A task and a habit share one borderless row base; a habit is distinguished by a **colored circular icon with a subtle glow plus a single weekly progress bar** (no card border).
- List items stay flat with hairline dividers; framed containers are reserved for sky tiles, project cards, menu tiles, and the "Now" focus group.
- A pill is an action with text; a round button is an action with an icon.
- A sheet is for settings and editing; a pop-over is for a short action in place.

## Wave 1 as shipped

The application after the rollout, which started on the evening of 21 December 2026. It grew from the [approved reference](#wave-1-approved-reference) and has moved on from it.

- **Current values** live in `platform/src/styles/tokens.css` and in the sections above; **current behavior** in [design-spec.md](design-spec.md). New work starts from here, not from the reference.
- A later change never goes into the reference. When a listed value changes again, update this table.
- Returning a shipped element to the reference is a new decision of the owner.
- Differences that nobody decided on purpose are tracked in GitHub Issues, not here.

**Known changes since the approval**

| Element | Reference | Shipped |
| --- | --- | --- |
| Title line on the main screens | titles 14–17 from the top, 35–41 px, own size per screen | one shared line y 20–68, 38 px (`--fs-hero`), clear of the iOS top-edge blur |
| Day circle | 30 | 32 (`--strip-circle`) |
| Photo of the day | F 64, A 66 | F 86, A 76 (`--sum-photo`) |
| Grouping row | five icons | five icons and a type filter |
| Bear on Today (Atlas) | large, between the title and the day strip | 150 px wide, beside the title (`--art-bear-w`) |
| Landscape (Frosted) | a drawn sky per screen | one living landscape on Today, Projects and Spheres, hung on `--art-horizon`, `--art-projects-horizon`, `--art-spheres-horizon` |
| Window light (Frosted) | Today and project screen | Today only |
| Panel blur (Frosted) | the picture blurred once by 11 px | live blur, `--frost-panel-blur-today` and `--frost-panel-blur` |
| In focus | two-column cards, cover 90 | horizontal gallery, cover 128 (`--pfocus-strip-h`), card 78 % wide |
| In progress | rows with an icon | two-column cover cards, cover 82 (`--pfocus-media-h`), title 13 |
| Activity hairline on Spheres | 3 px | 2 px (`--sph-hairline-h`) |
| Project cover | 132 | 180 (`--pjcover-h`) |
| Stage bar on the project screen | 4 px | 6 px (`--milestone-h`) |

## Wave 1 approved reference

> **Frozen.** Two approved mockups, **Frosted Light** and **Celestial Atlas**, as the owner approved them on 21 December 2026, before the Wave 1 rollout. Everything below describes those mockups and nothing else.
>
> - Never edit these values to match the application, a token or a later decision. Only a mistake in reading the mockup may be corrected.
> - Changes made since the rollout started belong to [Wave 1 as shipped](#wave-1-as-shipped).
> - The values are written out and do not refer to tokens, because tokens change.

**What the reference covers**

| Part | Drawn as |
| --- | --- |
| Today, Projects, Spheres with their summaries; project screen; bottom sheet and controls; materials, colors, motion | two finished mockups, one per theme |
| All other screens and sheets | one approved layout per screen, drawn before the themes; it fixes composition and sizes, while color, typeface and radii come from the two mockups |

**How to read the tables**

- Baseline: a 390 × 844 px screen. `y` is counted from the top **without the status bar**, `x` from the left edge. Measured values are rounded to 1 px, text sizes to 0.5 px.
- `F` is Frosted Light, `A` is Celestial Atlas; one value covers both.
- `14/20` is size / line height, `w500` is weight, `ls` is letter spacing, `caps` is uppercase, `r` is radius.

### Where the panel starts

The panel (the sheet with the list) starts at a **different height on each screen, by design**: each header holds different content.

| Screen | Panel top, closed | Last element above it | Gap to the panel | Panel top, summary open |
| --- | --- | --- | --- | --- |
| Today | F 190 · A 224 | day circles | F 19 · A 15 | F 447 with 2 spheres, 475 with 4 or more · A 352 on an empty day, 450 with 4 or more |
| Projects | 120 | row of years | F 36 · A 26 | F 343 · A 431 |
| Spheres | 98 | activity hairline | 8 | 738: bottom bar top minus the 42 px handle zone |
| Menu | no panel: tiles lie on the sky | — | — | — |

- The panel top is a fixed number per screen and theme.
- On Today and Projects the open height follows the content; the numbers above are for the listed content.
- Celestial Atlas Today is 34 px taller than Frosted Light because the bear is drawn between the title and the day strip.

### Shared shell

| Element | Geometry |
| --- | --- |
| Side margin of content | 20 |
| Screen title, Today | y F 16 · A 17; F 38/1.05 w300 ls −0.7 · A Georgia 41 w400 ls −1 |
| Screen title, Projects | y 14; F 36 w300 ls −0.6 · A Georgia 37 w400 ls −0.8 |
| Screen title, Spheres | y 14; F 35 w300 · A Georgia 36 w400 |
| Panel | full width, bottom at the bottom bar; radius on top only: F 26 · A 16 (Today 17) |
| Handle zone | Today 38, Projects 36, Spheres 42 tall; the whole zone is draggable |
| Handle | 44 × 4 pill, centred, 8 below the panel top |
| Handle caption | 12/16 (Spheres 12.5), centred, 16–18 below the panel top |
| Bottom bar | 64 tall (Today in Atlas 68), 1 px hairline on top, side padding 20; labels 14, active w500 with an underline |
| "+" button | 42 × 42, x 328, y 791; icon 19, stroke 2.1 |
| Fade above the bar | 32; Today in Atlas 28 |

### Today

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Date line | y 64, 13.5/18 | y 69, 13 |
| Inbox icon | 20 × 20, x 350, y 23, stroke 1.55 | same |
| Day strip, closed | y 122, x 16, width 359; weekday 12/16 | y 160 |
| Day strip, summary open | does not move | rises to y 122 |
| Day circle | 30, number 15; y 141–171, 19 above the panel | y 179–209, 15 above the panel |
| Plan dot | below the number | same |
| Grouping row | starts 38 below the panel top, 40 tall; icons 20 × 20, stroke 1.55; active label 13, gap 6 | same, with a 1 px rule below |
| List | starts 78 below the panel top | same |

Timeline:

| Element | Geometry |
| --- | --- |
| Thread | centred at x 34.5; node 7 × 7, small node 4 × 4, "Now" star 18 |
| Time | 13/20 at x 55 |
| Note text | A Georgia 19; F body text |
| Task row | 40 tall; checkbox 19 × 19 at x 55; title 16/21 at x 84 |
| Completed line | 34 tall |

Day summary (open):

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Caption | y 200, 10.5 w500 ls 1.8 caps | y 199, 11 ls 2 caps |
| Photo of the day | y 222, 64 × 64, r 14, 12 to the text | y 235, 66 × 66, r 10 |
| Mood | 22 | Georgia 22; empty state 19 |
| Energy | 13.5/18 | 14/19 |
| Waterline | y 308–324, between the photo and the total | — |
| Total | y 332, 24 w300, "tracked" 13 beside it | in the centre of the dial |
| Time by sphere | bar of light: y 366, 230 × 4, gaps 3 | dial 134 × 134 at x 239, y 201 |
| Sphere rows | from y 377, 28 tall; name 14, value 13.5 | from y 342, 31 tall, full width, 1 px rules; 15 |
| "N more spheres" | one row, 14 | same |

### Projects

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Years | plain words: y 60, 24 tall, 15, gap 16; selected w500 with an underline | framed control: y 62, 32 tall, r 10, 1 px border; cells 24 tall, 13, padding 5 × 10, r 7, gap 2 |
| List | starts 36 below the panel top, then padding 4 | same |
| Section heading | 11/16 w500 ls 1.6 caps, count 12; first one at y 164 | same |
| First cards | y 190 | same |
| In focus | two columns, gap 10, card 170 wide, cover 90; body padding 8 / 10 / 9 | same |
| Card text | title 15 w500, caption 12 | title Georgia 15 w400, caption 12 |
| Star | 22 × 22, 8 from the corner of the cover | same |
| In progress row | 61 tall, padding 10, gap 11; icon 40 × 40, r 15, glyph 19; title 15, caption 12.5, tag 12 | icon r 7 |
| Shelf row | 42 tall, text 14, count 13, chevron 12 × 18, gap 9 | same |
| Between sections | 16 | same |

Projects summary (open):

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Padding | 6 / 20 / 10 | same |
| Structure | two columns: signals x 20, width 194; gauge x 228, width 142, 14 px and a divider between them | gauge block on top, ruled ledger below |
| Signals | label 11, title 15.5 w500, caption 12; stage dots 5.5, gap 4; 11 between blocks | ledger from y 256, rows 67; label 10 w500 ls 1.4 caps, title Georgia 16, caption 12, value on the right 13 / 11.5 |
| `7 d / 30 d` | y 130, 11.5, gap 12 | segmented 88 × 30, r 10; cells 24 tall, 12, r 8 |
| Gauge | halo 102 × 102, y 156 | sextant 158 × 88, x 212, y 160 |
| Totals | 11, y 263 and 278 | Baskerville 23 and 19, labels 12 |
| Year line | y 310, 12; beads 6 × 6, gap 4 | y 398 |

### Spheres

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Period | right edge at x 370, y 20; range 13.5; arrows 24 × 24 | in a 138 × 28 frame, r 10; arrows 20 × 20 |
| Activity hairline | y 87, 3 tall (line 2), gap 3 | y 87, 3 tall, gap 2 |
| Meta line | 12, starts 50 below the panel top (y 148) | same |
| Sphere row | 70 tall, padding 14, gap 14 | same |
| Sphere icon | 38 × 38 circle, glyph 20, stroke 1.7 | 40 × 40 seal, r 10 10 10 3, same glyph |
| Row text | name 16.5, context 13 | name Georgia 17, context 13 |
| `···` | 34 × 38 | same |

Stars summary (open):

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Padding | 4 / 20 / 10 | same |
| Chart | y 102, 350 × 316 | same |
| Legend | y 449, 11.5 | y 445 |
| Selected sphere | y 503, 225 tall, no frame, padding 12 / 2 / 6 | y 495, 233 tall, 1 px frame, r 12, padding 14 / 15 / 13 |
| Name, active days | 21 w500, 12.5 | Georgia 21, 12.5 |
| Day marks | letters 11, drops 6.5 | letters 11, bars 40 × 2.5 |
| Period note | 14/20 | Georgia 14.5/20 |
| Feeling | question 13 w500, hint 11.5; stops 27 × 27 with 12.5 digits; end labels 10.5 | same |

### Project screen

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Header | 62 tall; the panel starts at y 62 | same |
| Panel padding | 16 / 20 / 40 | same |
| Cover | full content width, 132 tall, r 18 | r 10 |
| Text on the cover | inset 14; title 24, caption 12 | same |
| Stage bar | 14 below the cover; segments 4 tall, gap 8; label 12 | same |
| Tabs | 38 tall, padding 3, r 14, thumb r 12, text 13 | 40 tall, r 10, thumb r 8 |
| Section label | 11 w500 ls 1.6 caps | same |
| Card | padding 13 × 14, r 18, no frame | r 10, 1 px frame |
| Task row | 44 tall, gap 11, checkbox 21, text 15 | same |
| Habit day dots | 11.5 | same |
| Footer buttons | 44 tall, r 14, 14.5 w500, gap 10 | r 10 |

### Bottom sheet and controls

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Sheet radius | 26 | 16 |
| Drag zone | 26 tall, handle 42 × 4, 11 from the top | same |
| Body padding | 2 / 20 / 24 | same |
| Sheet title | 22 w300 | Georgia 22 |
| Close button | 32 × 32 | same |
| Field | label 12, 6 below it the input: 44 tall, r 14, padding 10 × 13, text 16 | input r 10 |
| Between fields | 14 | same |
| Segmented control | 38 tall | 40 tall |
| Chip | 32 tall pill, padding 7 × 12, text 13, dot 7, gap 8 | same |
| Switch | 46 × 26, knob 20 | same |
| Settings row | 60 tall, title 14.5 w500, caption 12 | same |

### Other screens and sheets

One approved layout per screen, drawn before the themes with side margins of 16–18. The tables give what each screen contains and the drawn sizes.

**How each theme dresses these screens.** Positions and sizes are the same in both themes. The parts below differ, and they take the place of the radii and typefaces in the tables that follow.

| Part | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Panel and sheet | mist glass, r 26, light rim | opaque chart paper, r 16, 1 px brass rim |
| Card, settings block, Menu tile | r 18, no frame | r 10, 1 px engraved frame |
| Button, field, segmented control | r 14, thumb r 12 | r 10, thumb r 8 |
| Chip, switch | pill | pill |
| Icon tile | 38–40 px: r 15 | 38–40 px: r 7; a sphere keeps its relief seal |
| Screen and sheet titles | Manrope w300 | Georgia w400 |
| Item titles (project, sphere, setting group) | Manrope w500 | Georgia w400 |
| Large numbers | Manrope, lining figures | Baskerville, lining figures |
| Divider between rows | 1 px, fades at both ends | 1 px, full width |
| List edge while scrolling | the text itself fades (mask), no dark strip | painted fade in the paper color |

**Task and habit rows (Today and lists)**

| Element | Geometry |
| --- | --- |
| Task row with a caption | 60 tall, 66 with the `Note` button; padding 6 vertical; touch areas 44 × 44 |
| Checkbox | ring 20 in a 44 × 44 touch area; text starts 45 after the area's left edge |
| Title, caption | 16/21, 13/18; sphere dot 7, 6 to the caption |
| `Note` button | 30 tall, icon 14, text 13, gap 4 |
| Spent time, timer button | 12; 44 × 44 with icon 20 |
| Habit row | 66 tall; habit icon 17 with seven week dots beside it: dot 7, gap 5 |
| Count stepper | `−` and `+` 42 × 44, value 28 tall, r 10, text 15 |
| Section heading | 14/19 |

**Task sheet and Inbox**

| Element | Geometry |
| --- | --- |
| Header | 61 tall; `Save` 40 tall, r 22, text 15 w600 |
| Title field, note field | 21/26 w500; 16/23; 10 between them |
| Time spent | row 44, value 16 w500; Hours and Minutes fields 42 tall, r 12, text 17, gap 10; timer button 40 tall, r 20 |
| Property group (When, Part of day, Spheres, Project) | 88 tall: heading 13 w500, then buttons 42 tall, r 14, text 14, gap 5; three in a row, four for Part of day; 1 px rule between groups |
| `…` menu | 254 wide, r 17; rows 49 tall, padding 19, icon 19, gap 12, text 15 |
| `Only this time` / `This and future` | choices 83 tall, padding 16, r 16, gap 9; title 17, caption 14 |
| Inbox sheet | tasks grouped by the day of capture; starts at y 98; header 55; group heading 44 tall, text 14; row 57 tall, text 16, chevron 19; footer 61 |

**Calendar, day notes, photo of the day**

| Element | Geometry |
| --- | --- |
| Calendar header | 48 tall; weekday row 34 tall, text 12 |
| Month | heading 19, 29 above the first week; week pitch 52; gap 22 between months |
| Day | circle 36, number 15; plan dot 4, 3 below the circle |
| Notes list | day heading 19 with the date 14 beside it; time column 48 wide, text 14, gap 10; note 16/23, padding 14 vertical, 1 px rule |
| Note editor | header 57; text field at least 119 tall, 16/23, padding 12 × 13, r 14 |
| Photo sheet | photo 354 × 144, r 12; two buttons 40 tall, gap 8; 12 between blocks |

**Habits**

| Element | Geometry |
| --- | --- |
| All habits header | round buttons 44; title and the `Part of day / Spheres` switch in one 44 px line, switch text 13, thumb r 10 |
| Habit in the list | 62 tall; icon tile 38, r 12, glyph 20; 12 to the text; name 15, plan 12; seven week dots 6, gap 3; chevron 20 |
| Empty state | icon tile 72, r 22, glyph 34; title 22; text 15/20; button 44 tall; example chips 44 tall |
| Habit page header | icon tile 46, r 14, glyph 24; title 27; caption 13 |
| Year map | cells 5.3, gap 1.5; month initials 11 |
| Month map | circles 30, week pitch 46, weekday 11, number 12; arrows 44 × 44 |
| Habit form | tracking `Yes / no · Count · Time`, `At least / At most` for the last two; icon button 52, r 15; name field 52 tall, text 17, r 14; segmented control 50 tall; day circles 42 × 44; sphere chips 44 tall, gap 6; label 13 w600, 8 above its control; 20 between groups |

**Project sheets, archive, year rollover**

| Element | Geometry |
| --- | --- |
| Project settings | cover 92 × 92, r 18; name 21; vision field 89 tall, 16/22; chips 37 tall, gap 7; two selects side by side, 44 tall, gap 10; collapsed row 55 tall with a 14 px value |
| New project | cover 72 × 72, r 16; fields 45 tall, r 12, gap 16 between groups; vision 68 tall; chips 38 tall, gap 8; `Create` 36 tall |
| Stage list | row 64 tall, mark 22, gap 12; name 16, state 13 |
| History | sorting, a `Notes only` filter, `Pin to project` under a note; day heading 19; text 16/23; 18 above and below each day; details row 40 tall, text 14 |
| Project note editor | 258 tall; header 50; text field 136 tall, padding 10, r 12; tools 44 tall |
| Link row | 67 tall, icon 17, title 16, host 13, `Edit` 42 tall |
| Project row in a shelf | 72 tall, thumbnail 48 × 48, r 13, gap 12; title 16, caption 13 with a 14 px status icon; `Restore` 42 tall |
| Status sheet | option 67 tall, icon 19, gap 12; name 15, description 13 |
| `Continue into YYYY` | sheet; project row 65 tall, checkbox 22, gap 11; title 15, caption 13; main button 46 tall, r 14 |

**Spheres**

| Element | Geometry |
| --- | --- |
| Row menu | sheet; title 20; rows 48 tall, text 16 |
| First run | title 25, text 14/20; chips 42 tall, r 14, icon 17, text 15, gap 8; own-sphere field 44 tall; footer 79 tall with a 44 px button |
| Sphere screen | header 50; icon seal 42 × 46; title 27, context 13; vision 17/23; tabs 46 tall, text 14; years 44 tall; focus cover 304 × 125, r 13, gap 10; habit row 49 tall |

**Menu, settings, quick add, timer**

| Element | Geometry |
| --- | --- |
| Menu tiles | first row at y 88; two columns, gap 10, 96 tall, r 19; icon 26, label 16; no panel |
| Upcoming group | heading 18, 10 above its block; block padding 16, r 16, text 14 |
| Settings | sheet from y 104; heading 17; group block r 18, side padding 14; row 54–55 tall, text 16, value 13; two-line row 60 |
| Menu items | row 48 tall, text 16, switch on the right |
| Quick add | one field and two buttons, `Save task` and `Save note`; text field 126 tall, 16/24, padding 14, r 15; switch row 48; two buttons 59 tall, r 12, gap 12; title 16 w600 with the destination 13 below it |
| Floating timer | 52 tall, r 20, 10 from the screen edges, 6 above the bottom bar; time 15 w500, title 14; buttons 44 × 46 |
| Agents, Data | back link 13, title 26; card padding 15, r 18, 25 between a heading and its card top; buttons 40 tall, r 12, gap 8; text 13/19 |
| Agent row | 66 tall, name 15 w500, access pill 11 |
| Import preview | three tiles 113 × 63, r 12, gap 8; number 20, caption 11.5 |
| Erase | confirmation field 43 tall, text 16; three stacked buttons 40 tall, gap 8 |

### Reference motion

| Movement | Value |
| --- | --- |
| Summary panel, full travel | Today: opens in 360 ms, closes in 330 ms. Projects: 300 / 320. Spheres: 320 / 340. Decelerates: `1 − (1 − t)³` on opening, a slightly softer power on closing |
| Summary panel, short travel | time shrinks with the distance, never below 120 ms |
| Summary panel under the finger | follows exactly; can be caught and reversed at any point; a flick faster than 0.35 px/ms decides the direction |
| Handle caption | crossfades while the panel moves: the old text leaves between 36 and 56 % of the travel, the new one arrives between 44 and 64 %, with a 2 px shift |
| Bottom sheet | 320 ms, `cubic-bezier(.22, 1, .36, 1)`; closes when pulled down more than 110 px or flicked faster than 0.35 px/ms; backdrop 240 ms |
| Segmented thumb | 260 ms, `cubic-bezier(.22, 1, .36, 1)`; label color 180 ms |
| Switch knob | 260 ms with a light overshoot, `cubic-bezier(.22, 1.25, .36, 1)`; track 220 ms |
| Checkbox | 200 ms with an overshoot, `cubic-bezier(.22, 1.4, .36, 1)`; fill 180 ms; the mark appears in 150 ms |
| Press | scale 0.92–0.96, 140 ms, `cubic-bezier(.2, .8, .2, 1)` |
| Glint on "+" and on a primary button | one pass along the rim, 440 ms / 420 ms, `cubic-bezier(.2, .7, .2, 1)`; restarts on every tap, never covers the icon |
| Toast | slides in 260 ms, fades 200 ms, stays 3.2 s |
| Edge fades of a list | 140 ms |
| Shelf chevron, activity hairline | 160 ms; 260 ms |
| Cloud Shadow (Frosted Light) | one pass 34 s, linear; fades in over the first 16 % and out over the last 16 % |
| Light on the foil (Celestial Atlas) | one pass 29 s, the light moves during the first third, then rests |

- Only `transform` and `opacity` move. The panel keeps its height and slides behind the bottom bar.
- **Reduce Motion:** ambient movement, glints and transitions stop; the panel still follows the finger and settles at once.
- Ambient movement stops while the app is hidden or covered.

### Reference colors

| Role | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Base behind everything | `#324b6d` | `#101b2b`; Today `#121d2e` |
| Main text | `#f7fbff` | `#faf0e0` |
| Secondary text | `#dceaf7` | `#b0becb` |
| Captions | `#bcd0e4` | `#8b9cae` |
| Accent | `#e2f2ff` | `#f2cd8c` |
| Progress toward goals | `#9ceee2` | `#f2cd8c` |
| Done | `#b8ecc8` | `#f2cd8c` |
| Needs attention | `#ffd0ab` | `#f0a984` |
| Personal feeling | `#ffd4ab` | `#f2cd8c` |
| Active tab | `#f4f9ff` with a cool glow | `#f2cd8c`, no glow |
| Bottom bar | `#2d4567` | `#101d2d` |
| "+" fill, icon | milky white to `rgba(196,220,242,.82)`, icon `#223854` | `#f2cd8c`, icon `#162235`; Today `#e8c99a` |
| Primary button | milky white to `rgba(224,240,252,.88)`, text `#223854` | `#f2cd8c`, text `#162235` |
| Card on the panel | `rgba(238,248,255,.11)`, light line on top | `rgba(26,44,61,.92)` to `rgba(18,33,48,.94)`, frame `#e6cb9938` |
| Field | `rgba(28,44,68,.42)` | `#122030`, frame `#e6cb9948` |
| Segmented track, thumb | `rgba(238,248,255,.10)`, `rgba(242,250,255,.22)` | `#142232d4`, `#263b50` |
| Switch off, on | `rgba(232,246,255,.18)`, `#9ceee2` | `#24384c`, `#f2cd8c` |
| Bottom sheet | `rgba(56,80,114,.94)` to `rgba(42,62,92,.97)` | `#1e3042` to `#132130`, frame `#f0d6a266` |
| Divider | `rgba(232,246,255,.18)`, fades at both ends | `#ecd7b430`, full width |

### Reference materials

Layers from back to front.

**Frosted Light: mist glass**

| # | Layer | Drawn as |
| --- | --- | --- |
| 1 | Sky on Today | vertical gradient `#294164`, `#45658c`, `#7899b8`, dawn `#edd0ba` at 47 %, `#6b8aa9`, `#476688`, `#2e486a` |
| 2 | Landscape | treeline on the waterline, umbel stems at the right edge, aurora, faint stars |
| 3 | Window light (Today, project screen) | one source high on the right: warm pool `rgba(255,232,202,.32)`, slanted beam blurred by 16 px, shade `rgba(16,30,54,.26)` on the opposite side |
| 4 | Cloud Shadow (Today) | `rgba(14,28,50,.36)`, drifts over sky and water, fades out before the list |
| 5 | Blur | the picture behind the panel blurred by 11 px once; stems pass from sharp above the edge to blurred under it |
| 6 | Glass body, Today and project screen | haze `rgba(244,251,255,.15)` from the top left over smoky blue: `rgba(46,68,98,.44)` on top, `.56`, `.68`, `rgba(42,62,92,.78)` at the bottom |
| 6 | Glass body, Projects and Spheres | even `rgba(54,78,110,.44)` with a warm glow `rgba(255,222,192,.22)` at the top right |
| 7 | Sheen | `rgba(255,244,228,.16)` on the top quarter, on the side of the light |
| 8 | Pearl edge | 1 px ring: warm arc `rgba(255,250,240,.92)` facing the light, cool reflection `rgba(182,222,252,.22)` opposite, almost nothing between. Projects and Spheres: an even top line `rgba(246,252,255,.46)` |
| 9 | Shadow | tight `rgba(12,26,48,.22)` 16 px plus wide `rgba(10,22,42,.20)` 14–28 px, both cast to the left, away from the light |
| 10 | List edges | the text itself fades over 6–32 px at the top and 22 px at the bottom; no dark strip |
| 11 | Bottom bar | opaque |

**Celestial Atlas: engraved chart paper**

| # | Layer | Drawn as |
| --- | --- | --- |
| 1 | Night paper | `#101b2c`, `#1c3244`, `#14263c`, `#101a2d` on Today; `#0e1929`, `#192d40`, `#101b2b` on Projects |
| 2 | Engraving | Bear on Today, Swift on Projects, star chart on Spheres; gold strokes from `#b88950` to `#f7ddb0`; faint astrolabe arcs |
| 3 | Panel paper | opaque diagonal gradient `#213344` to `#142231`; Today `#26394a` to `#162535` |
| 4 | Grain | fine still paper texture |
| 5 | Brass edge | 1 px on top, `#f0d6a294` |
| 6 | Shadow | `0 −2 4 #010e1c99`, `0 −8 18 #020c1840` |
| 7 | Handle | brass bar `#a37846`, `#ffefc2`, `#c9985c` |
| 8 | Cards | pressed in: inner shadow `0 2 5 rgba(5,12,22,.45)` |
| 9 | Bottom bar and "+" | opaque ink; pressed brass |

No blur and no transparency in the Atlas panel. With Reduce Transparency the Frosted panel is solid `#385174`.

### Reference on other phone sizes

- Text, rows, buttons and gaps keep their size on every phone. Only widths stretch: content fills the screen minus the 20 px margins.
- The artwork scales with the width.
- A taller screen shows more of the list; the panel starts at the same height.
- Narrow phones shrink these parts only:

| Width | Changes |
| --- | --- |
| up to 375 | photo of the day F 58, A 60; dial 124; Timeline thread at x 30.5, text at x 49 |
| up to 345 | title 36 on Today, 32 on Projects, 30 on Spheres; photo 54; dial 114; sextant 134 × 76, halo 88; feeling stops 23; Timeline thread at x 25.5, text at x 42; bottom bar labels 13 |

- On a screen lower than 640 px the panel starts higher: Today F 166, A 188; Projects 92; Spheres 76; bottom bar 52–54.

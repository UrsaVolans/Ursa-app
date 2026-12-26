# Ursa Design System

> **About this document**
> How the design is built in code: token rules, typography/spacing scales, theme architecture, shared UI components, and icons.
> - **How a screen must look** is defined only in [design-reference.md](design-reference.md). Where a token or a component differs from it, the reference wins and the token is changed.
> - **Exact token values** live only in `platform/src/styles/tokens.css`; raw HEX palettes are not repeated here.
> - Retired Themes A–C and Night Glass notes live in [archive/retired-specs.md](archive/retired-specs.md).

Purpose: nothing drifts from screen to screen, and a change of appearance ("make headings smaller") is made in one place and applies everywhere. `platform/src/styles/tokens.test.ts` checks the sphere palette and token naming rules.

## Rule

- Text sizes, spacing, corner radii, button sizes, shadows and colors come **only from tokens**: Tailwind classes from the tables below (`text-body`, `p-sp-7`, `rounded-card`, `bg-card`, …) or `var(--…)` in CSS.
- Pixel numbers and `#RRGGBB` colors live **only** in `platform/src/styles/tokens.css`. Arbitrary values in classes (`p-[13px]`, `text-[#333]`) and in `style={…}` are errors. Square brackets may only compose a value from tokens (`w-[min(var(--app-width),100%)]`) or hold a unitless number (`leading-[1.4]`). Exceptions are `0px`, `1px` and `2px` widths (borders, focus outline) and data that is not styling (a sphere or habit color from the database).
- Automated tests enforce these rules in CI: `platform/src/styles/no-raw-values.test.ts`, `platform/src/styles/tokens.test.ts`, and `platform/src/styles/blur-order.test.ts`.
- The default Tailwind scales are **disabled**: `p-4`, `text-lg`, `rounded-xl` and `bg-blue-500` do not exist.
- If a size or color has no token yet, take it from [design-reference.md](design-reference.md), then add a token to `tokens.css`, a utility to `app.css`, and a row to this document. If the reference does not have it, the owner decides first.

## Where things live (`platform/`)

| File | Contents |
| --- | --- |
| `src/styles/tokens.css` | All token values: **Frosted Light** (`:root` / `[data-skin="frosted"]`, default) and **Celestial Atlas** (`[data-skin="atlas"]`) |
| `src/styles/theme-d.css` | Shared sky, panel, dock, and surface layout rules consumed by both Wave 1 themes |
| `src/styles/parts.css` | Fills, frames, shadows and movement of the shared parts: buttons, card, field, segmented control, chip, stepper, switch, sheet, small menu, toast, notice. Sits in the `components` layer, so a class passed to a part wins |
| `src/styles/app.css` | Tailwind `@theme` mappings and shared rules (`body`, fields, buttons) |
| `src/styles/main-screens.css` | Frame of Today, Projects and Spheres: header over the picture, panel with the handle, list that scrolls inside it, place of the summary; header and grouping row of Today |
| `src/styles/day-summary.css`, `projects-list.css`, `projects-dash.css`, `spheres-skin.css` | Contents of the main screens: the day summary, the list and the summary of Projects, the list and the summary of Spheres |
| `src/styles/rows.css`, `timeline.css` | Rows of tasks and habits with the parts of the day; the Timeline mode |
| `src/styles/ideas.css` | Idea catcher over the frame of the notes and the rows of Inbox; the sheet of an idea |
| `src/styles/sheets.css`, `timer.css` | Contents of the task sheet, the repeat settings, Inbox and Quick add; the floating timer panel and the list of timers |
| `src/styles/secondary.css`, `calendar.css` | Frame of the secondary screens: sky, round buttons, title, panel with a list that scrolls inside it (Calendar, Notes, All habits, habit page, project screen, sphere screen, Agents, Data & backups); month calendar |
| `src/styles/habits.css`, `habit-page.css` | All habits, the habit form and the sheet of a day; the habit page |
| `src/styles/menu.css`, `settings.css`, `settings-pages.css`, `auth.css` | Menu on the sky; Settings sheet; Agents, Data & backups, and common states; Sign in and Agent access |
| `src/styles/motion.css`, `sky-art.css` | Shared micro-interactions, the picture behind the screens |
| `src/styles/project-screen.css`, `project-sheets.css` | The project screen with its three tabs and note sheet; project forms, stages, status, and year rollover |
| `src/styles/sphere-screen.css`, `sphere-sheets.css` | Sphere screen tabs and activity maps; sphere menu, sphere form, and first run |
| `src/lib/utils.ts` | `cn(…)` joins classes and knows our token utilities |
| `src/lib/skin.ts` | Theme entry point: `frosted` (default) and `atlas`, plus per-device Moving light preference; legacy stored values (A–D) resolve to `frosted` |
| `components.json` | shadcn/ui settings |
| `src/components/ui/` | Base components, see [Components](#components) |
| `src/components/shell/`, `src/styles/shell.css` | Shell: bottom bar, quick-add button and sheet (`quick-add-sheet`), pull-down, floating timer panel (`timer`), sky artwork (`sky-art`, masks from `public/art/*.svg`), app column (`data-slot="app"`, `"top"`) |
| `src/components/icons/` | Icons: UI icons, Lucide sphere/project icons, the ten pictograms of the spheres |
| `/design` | Showcase page displaying tokens, components, and icons (after sign-in) |

Tailwind's style reset (preflight) is **not enabled** so existing heading and paragraph margins remain predictable.

## Text

Optical scale calibrated for Manrope on 390 px screens (keeping `input` at `16 px` to prevent iOS Safari zoom and `tiny` at `11 px` for legibility):

| Class | Variable | px | Where |
| --- | --- | --- | --- |
| `text-display` | `--fs-display` | 44 | the large day-total number |
| `text-hero` | `--fs-hero` | 38 | the title of Today, Projects and Spheres |
| `text-title` | `--fs-title` | 24 | project cover title, secondary title |
| `text-sheet` | `--fs-sheet` | 22 | title of a sheet and of a question |
| `text-form` | `--fs-form` | 19 | title in the header of a form |
| `text-h2` | `--fs-h2` | 18 | years |
| `text-h3` | `--fs-h3` | 16 | project card titles, section card titles |
| `text-input` | `--fs-input` | 16 | input fields — **never below 16**, otherwise iPhone zooms the screen |
| `text-act` | `--fs-act` | 15 | `Cancel` and `Save` of a form, rows of the small menu |
| `text-btn` | `--fs-btn` | 14.5 | primary, secondary and danger buttons |
| `text-body` | `--fs-body` | 14 | tasks, habits, spheres, "Add…", main text |
| `text-toast` | `--fs-toast` | 13.5 | toast |
| `text-ui` | `--fs-ui` | 13 | chips, segmented controls, part-of-day headings; default size |
| `text-small` | `--fs-small` | 12 | captions, notices, secondary text |
| `text-tiny` | `--fs-tiny` | 11 | weekdays, time, small labels |

Exception: the digit inside the deadline ring has its own size so it fits cleanly inside the ring.

Weights: `font-light` 300 (day title, day-total number) · `font-normal` 400 · `font-medium` 500 (chosen items, values) · `font-semibold` 600 · `font-bold` 700 (screen and part-of-day titles, with `--tracking-title` `-0.015em` to keep headings crisp).

- **Default / Frosted Light:** Manrope (`--font`, bundled locally via `@fontsource-variable/manrope` with no external font requests) for body, display, and numerals.
- **Celestial Atlas:** keeps the same size scale and `>= 16 px` input floor while overriding `--font-display` (serif display titles, Georgia) and `--font-num` (lining numerals, Baskerville) in `tokens.css`.

## Corner radii

Radii of the shared parts depend on the theme, so a part needs no theme rule of its own:

| Class | Variable | Frosted Light | Celestial Atlas | Where |
| --- | --- | --- | --- | --- |
| `rounded-sheet` | `--r-sheet` | 26 | 16 | panel, bottom sheet |
| `rounded-card` | `--r-card` | 18 | 10 | card, settings block, Menu tile, notice, toast |
| `rounded-ctl` | `--r-ctl` | 14 | 10 | button, field, segmented control |
| `rounded-thumb` | `--r-thumb` | 12 | 8 | thumb of a segmented control |
| `rounded-menu` | `--r-menu` | 17 | 10 | small menu |
| `rounded-pill` | `--r-pill` | 999 | 999 | chip, switch, stepper, round button |

Fixed sizes for details inside a screen: `rounded-xs` 10 · `rounded-sm` 14 · `rounded-md` 18.

## Spacing

The classes `p-`, `m-`, `gap-`, `w-`, `h-`, `size-`, `inset-` … use names from the spacing scale (`p-sp-7`, `gap-sp-4`, `mt-sp-9`; zero is `m-0`, `mt-0`):

`sp-1` 2 · `sp-2` 4 · `sp-3` 6 · `sp-4` 8 · `sp-5` 10 · `sp-6` 12 · `sp-7` 16 · `sp-8` 20 · `sp-9` 24 · `sp-10` 32

Values outside the scale round to the nearest token (3 → 4, 5 → 6, 7 → 8, 9 → 8, 13 → 12, 14–18 → 16, 23/27 → 24, 34 → 32).

## Round buttons

| Class | Variable | px | Where |
| --- | --- | --- | --- |
| `size-btn-l` | `--btn-l` | 44 | the common touch size: `···`, icon of a project; height of buttons and fields |
| `size-btn-m` | `--btn-m` | 40 | color swatches, stepper, `Save` of a form |
| `size-btn-s` | `--btn-s` | 32 | close button of a sheet; the touch area around it is 44 |
| `size-btn-xl` | `--btn-xl` | 60 | picture picker |

Specialized circles: dashed "Add" circle is 19 px (`size-add-dot`); the checkbox of a task is 19 px (`--task-ring`).

## Shadow

- `shadow-card` (`--sh`) on cards, pills, and round buttons.
- `shadow-lift` (`--sh` + `--sh-lift`) on elevated cards and tiles.
- `shadow-pop` (`--pop-sh`) on pop-over menus and lifted dragged rows.

## Component-specific tokens

Specialized geometry tokens kept in `tokens.css` so no raw pixel numbers appear in components:

| Class | Variable | Value | Where |
| --- | --- | --- | --- |
| `max-w-app-width` | `--app-width` | 440 px | width of the application column (centered on wide screens until the large-screen layout) |
| `px-toast-px`, `py-toast-py` | `--toast-*`, `--toast-lift` | padding 11 × 14; 12 px above the bottom bar | toast |
| `min-h-notice-h` | `--notice-h`, `--dark-card` | 62 · Atlas 64 px | notice on a dark card |
| `h-seg-h`, `p-seg-pad` | `--seg-*` | 38 · Atlas 40 px, padding 3 | segmented control; its track is also the fill of chips and steppers |
| — | `--chip-h`, `--chip-dot`, `--chip-on-*` | 31.5 · Atlas 33.5 px, dot 7 | chip |
| `size-step-btn`, `min-w-step-min` | `--step-*` | 30, 34 px | stepper: buttons, value |
| `px-field-px`, `bg-field` | `--field-*` | 13 px | input field |
| — | `--btn-pri*`, `--btn-sec*`, `--btn-glint`, `--danger*` | token-defined | materials of the buttons |
| — | `--card-fill`, `--card-edge`, `--card-sh` | token-defined | material of a card on the panel |
| — | `--grain` | 120 × 120 px tile | still grain of the panel, sheets and the bottom bar (`public/art/grain.png`, 180 px drawn at 120: a speck is .67 px); Today in Frosted Light uses `--today-grain` (`grain-fine.png`) above the dock, attenuated by `--today-grain-strength` |
| — | `--az`, `--wl-source`, `--wl-haze`, `--wl-spot`, `--wl-cast` | .68; Projects, Spheres, Menu and sign-in .05 | the one light of a screen in Frosted Light and what follows from it: x of the light, direction of a haze, highlight on a small part, sideways offset of a shadow. A new shadow or haze takes its direction from them, never a number (`tokens.test.ts` checks this) |
| — | `--sheet-blur`, `--tile-blur` | 36, 17 px · Atlas none | backdrop blur for sheets and a filter on the screen-aligned lake sample under each Menu tile |
| — | `--sheet-fill`, `--frost-sheet-fill` | token-defined | glass of a bottom sheet over its blur; the denser fill for cards that have no blur |
| — | `--edge-h` | 30 px | height of the canvas with the bent edge of the glass (`shell/glass-edge`) |
| — | `--seg-sky`, `--seg-sky-on` | token-defined | track and thumb of a segmented control that lies on the open sky |
| — | `--mn-sun-*`, `--mn-glow*`, `--mn-rim*`, `--mn-tile-*` | token-defined | light of the sun on the tiles of Menu |
| — | `--glass-far-blur`, `--glass-near-blur`, `--glass-near-op`, `--plant-front-op` | 1.65, .86 px, 78, 42 % | stems of Today behind and in front of the glass (`GlassPlants` and `SkyFront` in `shell/sky-life`) |
| — | `--plant-quiet` | 1 px, 32 % | stems of Projects, Spheres and Menu |
| — | `--air-mask` | token-defined | cuts the light and the nearest stem at the rounded edge of the panel |
| — | `--frame-w`, `--field-clip` | 0 px · Atlas 1 px | frame of cards, buttons, menus and sheets. Frosted Light has none, so the light top line lies on the very edge; a transparent frame would push it 1 px down |
| — | `--lines-today`, `--lines-projects`, `--lines-spheres`, `--lines-summary` | Atlas only | engraved lines on the paper (`public/art/atlas-lines-*.svg`), listed before `--grain` in `background` |
| — | `--field-on` | token-defined | frame of a large field that takes the caret when its sheet opens |
| `max-w-login-width`, `py-login-pad`, `size-login-icon`, `text-login-title`, `p-login-field-pad` | `--login-*` | 340, 28, 72, 22, 14 px | sign-in page layout |
| `ease-spring` | `--spring` | `cubic-bezier(.22,1,.36,1)` | sheet, thumb, menu, toast |
| — | `--spring-knob`, `--spring-check`, `--press`, `--glide` | see `tokens.css` | knob of the switch, check mark, press, glint |
| `ease-soft` | `--ease` | `cubic-bezier(.3,.7,.2,1)` | day strip |
| `bg-scrim` | `--scrim` | token-defined | sheet backdrop dimming |
| `bg-photo-scrim` | `--photo-scrim` | token-defined | full-screen photo viewer backdrop |
| `max-h-sheet` | `--sheet-max-h` | 88% of screen height | maximum sheet height |
| `h-grab-zone`, `w-grab-w`, `h-grab-h`, `rounded-grab`, `bg-grab` | `--grab-*` | zone 26, handle 42 × 4 px | drag zone of a sheet |
| `h-form-head-h`, `px-save-px` | `--form-head-h`, `--save-px`, `--edge-mask` | 52, 18 px | header of a sheet; the text fades under it over 14 px |
| `w-menu-w`, `min-h-menu-row-h`, `px-menu-row-px`, `size-menu-ic` | `--menu-*` | 254, 49, 19, 19 px | small menu |
| `size-add-dot` | `--add-dot` | 19 px | dashed "Add …" circle |
| — | `--dock-h`, `--dock-btn`, `--dock-fade-h`, `--app-pad-bottom`, `--enter-shift` | 64, 42, 32, 104, 4 px | bottom bar: height above the safe area, quick-add button, dissolve above the bar; content padding; section enter shift |
| — | `--dock-bg`, `--dock-line`, `--dock-ink`, `--dock-on`, `--dock-on-glow`, `--dock-fade` | token-defined | bottom bar: fill, hairline, label, active label and glow, dissolve |
| — | `--trow-*`, `--row-mark`, `--row-end`, `--task-ring*`, `--meta-dot` | row at least 58, title 32 from the edge, right column 20; checkbox 19, dot 7 px | row of a task or a habit on Today, in the Inbox and in a project (`src/styles/rows.css`) |
| — | `--habit-box*`, `--step-h`, `--dot-*` | square 21, stepper 38, dot 7 px | habit in the list of a day: square, stepper, week of dots |
| — | `--habit-mix*`, `--habit-on`, `--tile*` | tile 38, 46, 52, 72 px | color of a habit softened by the theme (`data-tint` with `--habit-raw` gives `--hc`), and its icon tile |
| — | `--hab-*`, `--hf-*`, `--hp-*`, `--hd-*` | see `tokens.css` | All habits; habit form; habit page; sheet of a day |
| — | `--part-gap`, `--now-max` | 18, 160 px | parts of the day; the "Now" card scrolls inside when taller |
| — | `--tl-*` | see `tokens.css` | thread, nodes, rows and the `Now` pill of Timeline (`src/styles/timeline.css`) |
| — | `--sw-*` | 46 × 26, knob 20, inset 3, shift 20 px | switch |
| `max-h-sheet-task`, `h-sheet-inbox` | `--sheet-task-max-h`, `--sheet-inbox-h`, `--sheet-bottom`, `--sheet-foot` | top at 30 and 98 px | height of a tall form and of Inbox; where a sheet stands, the keyboard included |
| — | `--ts-*` | see `tokens.css` | task sheet, month and repeat settings (`src/styles/sheets.css`) |
| — | `--ib-*`, `--qa-*` | row 57, footer 61; field 126, buttons 59 px | Inbox; Quick add |
| — | `--tp-*`, `--timer-room` | panel 52, buttons 46, row of the list 64 px | floating timer; the room it takes above the bottom bar |
| — | `--sec-*` | see `tokens.css` | sky, beam and panel of a secondary screen: Calendar and Notes (`src/styles/secondary.css`) |
| — | `--cal-*` | cell 46, day circle 36 px | month calendar (`src/styles/calendar.css`) |
| — | `--wk-*` | line of light 4 px, words of the load 84 px | week of the Calendar (`src/styles/calendar.css`) |
| — | `--notes-*`, `--note-*` | time column 48, note field at least 119 px | Notes (`secondary.css`); note editor (`sheets.css`) |
| — | `--sphere-chip-dot` | 10 px | sphere chip dot |
| — | `--pj-*` | cover 132, row of a link 67 px | project screen (`src/styles/project-screen.css`) |
| — | `--pf-*` | cover 72, in the settings 92 px | New project and Project settings (`src/styles/project-sheets.css`) |
| — | `--stage-row-h`, `--status-row-h`, `--roll-*` | rows 64, 67, 65 px | Stages, Project status and `Continue into YYYY` (`project-sheets.css`) |

## Active Themes — Wave 1

Both active themes consume the same semantic tokens in `platform/src/styles/tokens.css`, switched via `data-skin` on `<html>` (managed by `platform/src/lib/skin.ts`). Exact color, shadow, and opacity values live **only** in `tokens.css`.

### Frosted Light (`frosted`, default)

- **Character:** light northern mist glass ("Quiet Air") over the fixed sky layer, combining **Window Light**, **Pearl Edge** specular rims, and slow ambient light and landscape motion (aurora, breeze, lights, and Cloud Shadow drift) controlled per device via `data-cloud="on|off"` (Settings → Moving light).
- **Frosted Light compositing.** The veil of Projects and Spheres belongs to the moving `sky-air` mask. Its height includes the corner radius independently of the scroll box. In Menu, `tile-lake` reuses the landscape artwork and waterline. Align the sample by column, row and `--menu-scroll`, blur it with extra room outside the cut, then apply the tint and rim. Reduce Transparency hides the sample and restores the plain card.
- **Blur budget:** `backdrop-filter` is allowed only on major chrome surfaces (`[data-slot="panel"]`, bottom sheets, Menu tiles), **never on individual scrolling list rows**. Always declare `-webkit-backdrop-filter` **before** `backdrop-filter` for iOS Safari (`blur-order.test.ts` checks this).
- **Fallbacks:** every translucent surface has a solid fallback under `@supports not (backdrop-filter)` and `prefers-reduced-transparency: reduce`. Ambient motion disables cleanly under `prefers-reduced-motion: reduce` and when Moving light is switched off.

### Celestial Atlas (`atlas`)

- **Character:** opaque ink-navy chart paper with brass gold rules, engraved seal accents, Georgia display serif titles, Baskerville lining numerals, slow foil light across the engraved Bear (controlled by Settings → Moving light), and **zero `backdrop-blur`**.
- **Surface framing:** keeps the same `[data-slot="sky"]`, `[data-slot="panel"]`, dock, and sheet hierarchy as Frosted Light while swapping tokens and typography for crisp paper contrast.

### Sky artwork

- `platform/src/components/shell/sky-art.tsx` (`src/styles/sky-art.css`) renders per-screen artwork from `platform/public/art/` behind the panel. Layers from back to front: `landscape` (still picture, softened water, aurora, independent reflection and diffuse light), `sky-art` (chart or shore, stars, stems), `sky-air` (window light and Cloud Shadow of Today, nearest stem, fireflies; cut at the edge of the panel), then the header and the panel. The panel of Today holds its own copies of the stems around the glass: `glass-far`, `glass-near`, `glass-body`, `glass-front`. Between the last two, and on Projects and Spheres alone, lies `glass-edge` (`shell/glass-edge.tsx`, maths in `src/lib/glass-edge.ts`): the still picture, including the reflection on Projects and Spheres, drawn again, bent, along the top edge of the panel. It replaces `backdrop-filter: url()`, which Safari does not support; it is drawn only when the panel appears, changes its size or moves:
  - Frosted Light: a still picture per screen (`frosted-landscape.webp`, `frosted-lake-projects.webp`, `frosted-lake-spheres.webp`) and shore masks (`frosted-treeline.svg`, `frosted-shore.svg`). The independent `reflection-projects.webp` and `reflection-spheres.webp` layers sample each sky above the waterline. Each has its own baked soft mask and extends from the waterline to the bottom of the viewport. The edge canvas samples the same layer at the same opacity. Aurora, plants and lights are never painted into a picture: they are canvases in `sky-life.tsx`, with the motion maths in `src/lib/sky-scene.ts` and colors in the `--life-*` tokens.
  - Celestial Atlas: a night sky per screen with an engraved figure (`atlas-today-*.webp`, `atlas-projects-*.webp`, `atlas-spheres-sky.webp`), and faint lines on the paper of the panels (`atlas-lines-*.svg`).
- **Plates of projects without a photo:** `plate-frosted-1.svg` … `-4` and `plate-atlas-1.svg` … `-4`, chosen by `src/lib/project-plate.ts`.
- All pieces of a screen are placed from its waterline (`--art-horizon`, `--art-projects-horizon`, `--art-spheres-horizon`) in `--art-unit`, 1/390 of the column.
- **Motion budget of living layers:** aurora about 12 frames per second at a third of the resolution, lights about 20, plants redrawn only while they move; full frame rate only while the nearest stem settles.

### Semantic token categories and data colors

Exact values are defined once in `platform/src/styles/tokens.css` (and checked by `tokens.test.ts`):

- **Text & strokes:** `--ink`, `--ink2`, `--ink3`, `--ink4`, `--line`, `--sel-ink`, `--sel-ink-muted`.
- **Surfaces & elevation:** `--bg`, `--card`, `--edge`, `--note`, `--soft`, `--chip`, `--gray-soft`, `--field-*`, `--sel`, `--sel-strong`, `--seg-*`, `--chip-on-*`, `--card-*`, `--dark-card`, `--sheet-task-*`, plus shadow tokens (`--sh`, `--sh-lift`, `--pop-sh`, `--drag-sh`).
- **Semantic accents & statuses:** `--accent` (links, headings, actions), `--goal` (progress, chosen chip, switch, running timer), `--warn`, `--danger`, `--danger-soft`, `--danger-edge`, `--late`, `--st-done*`, `--st-frozen*`, `--st-cancelled*`, `--st-closed*`.
- **Data colors (`--sphere-1` … `--sphere-10`):** synced with `platform/src/lib/spheres.ts`. A sphere, project, or habit's own color is **data** from the database, not styling, so it may be passed via `style={{ color: sphere.color }}` or a custom property such as `--c`.

### Component surface rules

Rows, cards and tiles of every screen are drawn in [design-reference.md](design-reference.md). In code:

- **Tasks, habits, notes, spheres:** borderless rows on the panel, never a framed card per row. Rows of tasks and habits have no dividers between them; notes and spheres do.
- **Icons of spheres:** a soft circle of light in Frosted Light, an engraved seal in Celestial Atlas (`--sph-icon-*`). Colors of spheres are deep: a glyph on the glass or on a seal takes a lighter tint, `color-mix(in srgb, <color> 55%, var(--ink))`.
- **Menu tiles:** lie directly over the sky, without an outer panel.

## Components

Shared building blocks live in `platform/src/components/ui/` and are previewed on `/design`. Build new screens from these primitives rather than creating duplicate markup.

| Component | File | Usage |
| --- | --- | --- |
| `Card` | `card.tsx` | `<Card>`; a sphere, project or habit of a list via `<Card kind="task">`; tasks and habits of a day are rows (`components/today/task-row.tsx`, `habit-day-row.tsx`) |
| `Button` | `button.tsx` | `variant`: `primary`, `ghost` (secondary), `danger`; `disabled` is shown at 34 % |
| `Round` | `button.tsx` | round icon button (`size="m"`, `"sm"`, `"s"`; pressed via `aria-pressed` / `aria-expanded`) |
| `Pill` | `button.tsx` | pill action with text |
| `Segmented` | `segmented.tsx` | segmented control (`options`, `value`, `onChange`, `label`) |
| `Chip` | `chip.tsx` | a pill that is chosen or not (`on`, `color` of the dot); a link or a label takes the same look with `data-slot="chip"` |
| `Stepper` | `stepper.tsx` | minus, value, plus (`label`, `value`, `onChange`, `min`, `max`, `step`, `format`) |
| `Switch` | `switch.tsx` | switch on its own; a row that toggles as a whole keeps `role="switch"` and holds `data-slot="sw"` |
| `Field`, `Input`, `Textarea`, `GrowText` | `field.tsx` | text inputs (minimum 16 px); `Field` adds the label and the error line; `GrowText` is a text without a frame that grows with its lines |
| `AddButton` | `add-button.tsx` | "Add …" row with dashed circle (or custom `icon`) |
| `Sheet` | `sheet.tsx` | bottom sheet (`open`, `onOpenChange`, `title`, `actions`); the header stays, the body scrolls; closes by button, backdrop tap, Escape, pull-down or flick |
| `SheetFrame`, `FormHead`, `SheetBody` | `sheet.tsx` | sheet with a form: `<SheetFrame split>` holds `FormHead` (Cancel, title, `···`, Save) and `SheetBody` |
| `SheetHead` | `sheet.tsx` | title and close button of a sheet without a form, for a view inside `SheetFrame` |
| `LookCard` | `look-card.tsx` | card with twelve icons and `All icons ›`; what stands under them is passed in (colors of a habit, photo of a project) |
| `SheetViews`, `useSheetGrow` | `sheet-motion.tsx` | one view of a sheet replaces another; a sheet changes its height smoothly when a part opens |
| `Menu` … | `menu.tsx` | small menu; `danger` puts a row under a rule, a caption goes into `<small>`; inside a sheet it darkens the sheet (`MenuTrigger`, `MenuContent`, `MenuItem`, `MenuRadioGroup`, `MenuRadioItem`) |
| `confirm()` | `confirm.tsx` | `await confirm({ title, text, yes, danger })` → `boolean` |
| `toast()` | `toast.tsx` | brief message above the bottom bar (3.2 s, `ms` changes it), with an optional `action` |
| `Notice` | `notice.tsx` | state of the screen as the first row of the list (`icon`, `title`, `text`, `action`) |
| `ListSkeleton`, `LoadErrorState`, `SaveErrorStrip` | `state.tsx` | delayed loading skeleton, empty load-error state, and inline failed-save strip for sheets (paired with `useSheetSave` in `use-sheet-save.ts`) |

`<Toaster />` and `<ConfirmHost />` are mounted once at the root (`routes/__root.tsx`). Sheet and Menu use Radix primitives (via shadcn/ui) for keyboard and screen-reader accessibility; focus does not auto-jump into text fields on open so mobile keyboards do not pop up unexpectedly; only Quick add, a new task and a new project put it into their first field once the sheet stands. With the keyboard open a sheet stands on it (`use-keyboard.ts`).

## Icons

UI icons live in `platform/src/components/icons/paths.ts`; expanded Lucide sphere/project icons live in `platform/src/components/icons/lucide.ts` (appended to `ICON_GROUPS`). Spheres, projects and habits choose from the same card of icons (`ui/look-card.tsx`). The sphere form adds a group of ten pictograms (`SPHERE_PICTOGRAMS`); the icon of a sphere is always drawn through `sphereIcon` (`components/icons/sphere-icon.ts`), which maps older keys to them.

| Component | Usage |
| --- | --- |
| `Icon` | `<Icon name="plus" size={18} stroke={2} />`; default 20 px, stroke 1.8 (`UI_ICONS`) |
| `PickIcon` | sphere/project/module icon by data key (fallback: star; default 22 px) |

### shadcn/ui integration

New components come from shadcn/ui (`components.json`, `src/components/ui/`) and are adapted to Ursa tokens. Standard shadcn color names (`primary`, `muted`, `popover`, `destructive`, `border`, `ring`, …) map to our tokens in `app.css`. There is intentionally no `input` color token because `text-input` is the font-size token (use `border-field-edge` / `bg-field`).

## When to use what (summary)

- A task and a habit share one borderless row base; a habit is distinguished by its **icon and seven week dots**.
- List items stay flat with hairline dividers; framed containers are reserved for project cards, settings groups and menu tiles.
- A pill is an action with text; a round button is an action with an icon.
- A sheet is for settings and editing; a small menu is for a short action in place.

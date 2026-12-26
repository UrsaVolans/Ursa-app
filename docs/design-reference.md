# Design Reference — Ursa App

> **About this document**
> **How the application must look**: every screen in the two Wave 1 themes, **Frosted Light** and **Celestial Atlas**, as the owner approved them. It is the only target for design work.
> - It does not describe the current application. For that, read the code.
> - Token rules and shared components: [design-system.md](design-system.md). Behavior and flows: [design-spec.md](design-spec.md).
> - Which screens are measured, built and checked: [#627](../../../issues/627).

## Rules

1. **The reference is the target.** Where the application, a token or another document differs from it, the reference wins.
2. **A decision is the owner's own words with a date.** A commit, a merge, a contributor's report or silence is not a decision.
3. **A value changes for two reasons only:** the owner decided so (add a row to [Decisions](#decisions-after-the-approval)), or the mockup was read wrongly.
4. **Found a difference in the application?** Open an issue. Never edit the reference to match the application.
5. **Nothing is invented silently.** A value that no mockup shows is written down as proposed and shown to the owner before it is built.

Every value has one of three marks:

| Mark | Meaning |
| --- | --- |
| no mark | read from the approved mockup |
| `(owner, 23 Dec)` | the owner's decision outside the mockups, with its date in 2026 |
| `(proposed)` | absent from the mockups and derived from the general rules; waits for the owner |

A mark in a heading covers everything under that heading.

## What is approved

The reference has two layers, both approved before the rollout began on the evening of 21 December 2026.

| Layer | Defines | Drawn as |
| --- | --- | --- |
| **Layouts** | what a screen contains, its structure, behavior and labels; sizes of all screens except the main ones | one approved layout per screen, drawn before the themes |
| **Themes** | appearance: colors, materials, typefaces, radii, motion; sizes of Today, Projects, Spheres with their summaries | two finished mockups, one per theme |

Where a theme mockup omits or changes something that the layout contains, the layout stays: the themes were a new skin on the same skeleton.

### Decisions after the approval

| Date | Decision |
| --- | --- |
| 22 Dec | Mood is one of six calm words, energy is a number from 1 to 10 |
| 22 Dec | A sphere can be rated from 0 to 10 for a period, with a short note |
| 22 Dec | Projects get into `In focus` by a star set by hand |
| 22 Dec | The Frosted Light landscape moves on Projects and Spheres as well as on Today |
| 22 Dec | Activity of a sphere is shown as circular `Week / Month / Year` maps. No mockup exists for them |
| 23 Dec | The photo of the day in the summary is larger than drawn |
| 23 Dec | The Today summary has a quiet line of facts: tasks done, habits |
| 23 Dec | A habit can be edited straight from the list of habits |
| 24 Dec | The application returns to the reference everywhere, except for the decisions in this table |
| 24 Dec | The habit page is the approved layout with the year on top and the month below; the circular maps leave that page |
| 24 Dec | The day strip shows a week from Monday to Sunday |
| 24 Dec | The day sheet of a yes/no habit has two buttons only: a tap on `Done` or `Not done` saves and closes it, and a chosen `Not done` looks neutral |
| 24 Dec | `At most` habits: a past day without a record counts as kept |
| 24 Dec | The look of the habit page in both themes, with the values that the layout did not show |
| 24 Dec | The photo of the day is 88 × 88 |
| 24 Dec | In the day summary the line of facts stands under the energy, a stage reached that day has its own row, and a tap on the total shows the time by task |
| 24 Dec | The look of the lists on Today and of the cards on Projects in both themes |
| 24 Dec | A project with a photo opens with a large cover; a project without one has a plate with its icon, with several backgrounds for each theme given at random |
| 24 Dec | In the task sheet the date and the part of day are segmented controls, spheres and projects are chips |
| 24 Dec | A task of a project has `Remove date` in its menu instead of `Move to Inbox`: it stays in the project |
| 24 Dec | A new task from a project opens the task sheet with the project and its spheres chosen and without a date |
| 24 Dec | With several timers a small arrow stands beside the time on the panel; a tap on the title opens their list |
| 24 Dec | The look of the calendar, notes, the note editor and the sheet of the photo of the day in both themes |
| 24 Dec | In its sheet the photo of the day takes up to 45 % of the screen height |
| 24 Dec | The `Day notes` block with `+ Note` always closes the list on Today, also without notes |
| 24 Dec | The note editor has `Cancel` on the left, as the task sheet |
| 24 Dec | The look of all habits and of the habit form in both themes |
| 24 Dec | In the list of habits `···` takes the place of the chevron; a habit can be moved to another part of the day |
| 24 Dec | A changed goal and changed days of a habit count from today on; past days do not change |
| 24 Dec | The habit form shows twelve icons, the rest under `All icons`, and all ten colors |
| 24 Dec | The look of the history, links, note, stages, status, forms, year boards and shelves of projects in both themes |
| 24 Dec | While the history of a project is read, its head and path scroll away; the tabs and the line `Latest`, `Notes only` stay, and the title moves to the header |
| 24 Dec | In an ended project the tasks and stages are closed; notes, photos and links can still be added |
| 24 Dec | A project leaves the board of this year through its `···`, the board of a coming year by `×` |
| 24 Dec | Stages and links leave the project settings; `+ New project` stands under the active projects, above the shelves |
| 24 Dec | A stage is `finished`, a project and its shelf are `Completed` |
| 24 Dec | The look of the menu, screen, activity and form of a sphere and of the first run in both themes |
| 24 Dec | On the screen of a sphere the projects in focus are cards and the others are rows below them, without repeats |
| 24 Dec | A full circle in the activity of a sphere means an active day: a completed task, a marked habit or 15 minutes. It does not show how much was done. The year is twelve small months; a tap on a day opens it on Today |
| 24 Dec | A sphere is removed without a question and with `Undo`; its tasks, projects and habits stay |
| 24 Dec | The spheres use their ten own pictograms everywhere; an existing sphere with an icon of the same meaning gets the new drawing |
| 24 Dec | The look of Menu, the settings with their pages, agents, data and erasing in both themes |
| 24 Dec | Menu has no panel: its tiles lie over the lake, in Celestial Atlas over the star chart |
| 24 Dec | One switch `Moving light` stops all slow movement; window light and pearl edge have no switches |
| 24 Dec | The sign-in screen with the Bear and the page of agent access; `Sign out` at the end of the settings, without a question |
| 24 Dec | A failed save keeps the sheet open with its text; without a connection records can be read and not changed; no error codes on the screen |
| 24 Dec | The small values that the mockups do not show are accepted as written in this document |
| 24 Dec | From another day a tap on `Today` in the bottom bar returns to today |
| 24 Dec | Stars: a period without a note offers `+ Add a note`, and without active days says that there are no records yet; a month of another year is written with its year |
| 24 Dec | `N active days` on a focus card counts the last 7 days |
| 25 Dec | Glass of Frosted Light after a check on a phone: nothing sharp shows through sheets and through the tiles of Menu; the pearl edge runs along the top only, the sides have no line; the grain is fine on every screen; a large field that takes the caret by itself has a quiet frame |
| 25 Dec | The photo of the day stays 88 × 88 in both themes |
| 25 Dec | A task may have a time: the fifth segment of `Part of day` in the task sheet. The time chooses the part of the day and stands in the row on Today |
| 25 Dec | A task, a habit and a day note turn into each other: the title of the sheet of an existing entry is the switch, with its own icon |
| 26 Dec | The look of `Idea catcher` in both themes: a list on the glass panel of the notes, not on the open sky |
| 26 Dec | One old idea a day stands above the list under `Remember this?`; there are no tags, folders and counters |
| 26 Dec | `+` has a third button, `Save idea`; the kinds an entry can turn into include an idea |
| 26 Dec | Menu has no `Idea or bug`: its tiles are `Habits`, `Inbox`, `Idea catcher` and `Notes` |
| 26 Dec | Frosted Light: every screen has one source of light and everything follows from it; the glass has a thickness with a bent edge; denser glass, lighter captions and a quieter nearest stem under the text; the bottom sheet has an edge and a highlight; one "+" on every tab. No shade under the day strip |
| 26 Dec | Frosted Light, Today, Projects and Spheres — Diffuse reflected light on the lake, no added glints. “Too many small details break up the image and distract the eye from the information” (owner, translated). Shimmer remains an idea for a future motion review. |
| 26 Dec | Frosted Light, Projects and Spheres — “Keep this layer separate from both the background and the glass so we can try different saturation levels and shapes” (owner, translated). |
| 26 Dec | Frosted Light, Projects and Spheres — “I agree with the northern reflection” and “I prefer A, it is closer to our calm, fresh morning/evening palette” (owner, translated). Light aquamarine reflection. |
| 26 Dec | Frosted Light, Projects and Spheres — “Let’s go with A” (owner, translated). Thin refracting edge. |
| 26 Dec | Frosted Light — “I agree, let’s record it that way” (owner, translated). Light matte glass for Menu tiles and dense matte glass for bottom sheets throughout the app. |
| 27 Dec | Frosted Light — “Adopt the new procedure and correct the rollout” (owner, translated). Quiet Today grain, continuous shading outside the panel corners and visible lake blur through Menu tiles. |

## How to read the tables

- Baseline: a 390 × 844 px screen. `y` is counted from the top **without the status bar**, `x` from the left edge. Measured values are rounded to 1 px, text sizes to 0.5 px.
- `F` is Frosted Light, `A` is Celestial Atlas; one value covers both.
- `14/20` is size / line height, `w500` is weight, `ls` is letter spacing, `caps` is uppercase, `r` is radius.
- Values are written out and do not refer to tokens, because tokens change. A color of a sphere or a habit is data and is not listed.

## Where the panel starts

The panel (the sheet with the list) starts at a **different height on each screen, by design**: each header holds different content.

| Screen | Panel top, closed | Last element above it | Gap to the panel | Panel top, summary open |
| --- | --- | --- | --- | --- |
| Today | F 190 · A 224 | day circles | F 19 · A 15 | F 386 on an empty day, 419 with one sphere, 447 with two, 475 with three or more · A 352, 388, 419, 450 |
| Projects | 120 | row of years | F 36 · A 26 | F 343 · A 431 |
| Spheres | 98 | activity hairline | 8 | 738: bottom bar top minus the 42 px handle zone |
| Menu | no panel: tiles lie on the sky (owner, 24 Dec) | — | — | — |

- The panel top is a fixed number per screen and theme. In Frosted Light the summary remains visible outside both rounded corners throughout the pull. The shading on Projects and Spheres follows the arc through the full radius, even at full extension. No horizontal seam crosses the exposed corners.
- On Today and Projects the open height follows the content; the numbers above are for the listed content. On Today one more row in the summary adds F 28 · A 31; the larger photo of the day fits without moving the panel.
- Celestial Atlas Today is 34 px taller than Frosted Light because its day strip sits lower, at y 160: the bear stands at full size to the right of the title.

## Shared shell

| Element | Geometry |
| --- | --- |
| Side margin of content | 20 |
| Screen title, Today | y F 16 · A 17; F 38/1.05 w300 ls −0.7 · A Georgia 41 w400 ls −1 |
| Screen title, Projects | y 14; F 36 w300 ls −0.6 · A Georgia 37 w400 ls −0.8 |
| Screen title, Spheres | y 14; F 35 w300 · A Georgia 36 w400 |
| Panel | full width, bottom at the bottom bar; radius on top only: F 26 · A 16 (Today 17) |
| Handle zone | Today 38, Projects 36, Spheres 42 tall; the whole zone is draggable |
| Handle | centred pill. Today F 42 × 3.5, A 44 × 4; Projects 42 × 3.5; 8 below the panel top. Spheres 44 × 3.5, 11 below |
| Handle caption | 12/16 (Spheres 12.5), centred, 16–18 below the panel top |
| Bottom bar | 64 tall (Today in Atlas 68), 1 px hairline on top, side padding 20; labels 14, active w500 with an underline |
| "+" button | 42 × 42, x 328, y 791; icon 19, stroke 2.1; on Today in Atlas the sign is a 26 px glyph |
| Fade above the bar | 32; Today in Atlas 28 |

## How each theme dresses the screens

The layouts were drawn once, before the themes. Positions and sizes are the same in both themes; the parts below differ. Every screen is described under [Complete screens](#complete-screens).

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

## Motion

| Movement | Value |
| --- | --- |
| Summary panel, full travel | Today: F opens in 370 ms, closes in 340 ms; A 360 / 330. Projects: 300 / 320. Spheres: 320 / 340. Decelerates: `1 − (1 − t)³` on opening, a slightly softer power on closing |
| Summary panel, short travel | Today: time shrinks with the distance, never below 120 ms. Projects and Spheres: the full time |
| Summary panel under the finger | follows exactly; can be caught and reversed at any point; a flick faster than 0.35 px/ms decides the direction, on Today 0.38 and only if the last movement is not older than 77 ms |
| Handle caption | crossfades while the panel moves. Old text leaves / new one arrives, in % of the travel: Today A 36–56 / 44–64, Today F 48–60 / 56–68, both with a 2 px shift; Projects and Spheres 0–48 / 32–80, 4 px |
| Summary content | appears while the panel moves: Today A from 14 % of the travel, Today F between 6 and 68 % |
| Bear, Swift | with the summary opening the bear shrinks by 21 % and its labels 01–03 fade in the first 38 % of the travel; the swift fades to .30. With Reduce Motion the bear turns into a blind impression |
| Bottom sheet | 320 ms, `cubic-bezier(.22, 1, .36, 1)`; closes when pulled down more than 110 px or flicked faster than 0.35 px/ms; backdrop 240 ms |
| Segmented thumb | 260 ms, `cubic-bezier(.22, 1, .36, 1)`; label color 180 ms |
| Switch knob | 260 ms with a light overshoot, `cubic-bezier(.22, 1.25, .36, 1)`; track 220 ms |
| Checkbox | 200 ms with an overshoot, `cubic-bezier(.22, 1.4, .36, 1)`; fill 180 ms; the mark appears in 150 ms |
| Press | scale 0.92–0.96, 140 ms, `cubic-bezier(.2, .8, .2, 1)`; checkbox and stepper .88, chip .94, 120 ms |
| Glint | one pass along the rim of "+" (Frosted Light only, 440 ms) and across a primary button (both themes, 420 ms), `cubic-bezier(.2, .7, .2, 1)`; restarts on every tap, never covers the icon |
| Toast | slides in 260 ms, fades 200 ms, stays 3.2 s |
| Edge fades of a list | 140 ms |
| Shelf chevron, activity hairline | 160 ms; 260 ms |
| Cloud Shadow (Frosted Light) | one pass 34 s, linear; fades in over the first 16 % and out over the last 16 % |
| Light on the foil (Celestial Atlas) | one pass 29 s, the light moves during the first third, then rests |

- Only `transform` and `opacity` move; on Today in Frosted Light the summary is also revealed with `clip-path`. The panel keeps its height and slides behind the bottom bar.
- **Reduce Motion:** ambient movement, glints and transitions stop; the panel still follows the finger and settles at once.
- Ambient movement stops while the app is hidden or covered.

## Colors

| Role | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Base behind everything | `#324b6d`; Projects and Spheres `#344c6e` | `#101b2b`; Today `#121d2e` |
| Main text | `#f7fbff` | `#faf0e0` |
| Secondary text | `#dceaf7` | `#b0becb`; Projects `#aebcc9` |
| Captions | on the glass of a panel `#d3e2f1` (owner, 26 Dec), in sheets `#bcd0e4` | `#8b9cae` |
| Accent | `#e2f2ff` | `#f2cd8c` |
| Progress toward goals | `#9ceee2` | `#f2cd8c` |
| Done | `#b8ecc8` | `#f2cd8c` |
| Needs attention | `#ffd0ab` | `#f0a984` |
| Personal feeling | `#ffd4ab` | `#f2cd8c` |
| Active tab | `#f4f9ff` with a cool glow | `#f2cd8c`, no glow; Today `#ffe7bd` |
| Bottom bar | `#2d4567` | `#101d2d`; Today `#111e2e` |
| "+" fill, icon | the same lit glass on every tab (owner, 26 Dec): `rgba(255,252,246,.98)` at the light, `rgba(226,240,252,.90)` at 52 %, `rgba(190,214,238,.88)` at the edge; icon `#223854` | `#f2cd8c`, icon `#162235`; Today `#e8c99a` |
| Primary button | milky white to `rgba(224,240,252,.88)`, text `#223854` | `#f2cd8c`, text `#162235` |
| Card on the panel | `rgba(238,248,255,.11)`, light line on top | `rgba(26,44,61,.92)` to `rgba(18,33,48,.94)`, frame `#e6cb9938` |
| Dark card: tiles and cards on the sky, cards with small text on the light part of the panel (owner, 24 Dec) | haze `rgba(244,251,255,.16)` from the side of the source, `rgba(232,246,255,.05)` at 60 %, over `rgba(46,68,98,.72)`; light line on top. Tiles of [Menu](#menu) have a light of their own | as the card on the panel |
| Button of a dangerous action (owner, 24 Dec) | text `#ffd0ab`, fill 12 % and frame 34 % of it | text `#f0a984`, fill 10 % and frame 33 % of it |
| Field | `rgba(28,44,68,.42)` | `#122030`, frame `#e6cb9948` |
| Segmented track, thumb | `rgba(238,248,255,.10)`, `rgba(242,250,255,.22)`; on the open sky (All habits, calendar) `rgba(40,60,90,.70)`, `rgba(242,250,255,.18)` (owner, 26 Dec) | `#142232d4`, `#263b50` |
| Switch off, on | `rgba(232,246,255,.18)`, `#9ceee2` | `#24384c`, `#f2cd8c` |
| Knob of the switch off, on | `#ffffff`, `#1d354c` | `#faf0e0`, `#162235` |
| Bottom sheet | from the top `rgba(52,79,111,.84)`, `rgba(40,61,90,.91)` at 37 %, `rgba(34,54,82,.95)`. At the source on the top edge, ellipse 42 % × 5 `rgba(255,249,230,.38)` gone at 90 % over ellipse 76 % × 145 `rgba(244,248,255,.13)` gone at 81 % (owner, 26 Dec). Without a blur behind it (cards of sign-in and agent access) `rgba(56,80,114,.94)` to `rgba(42,62,92,.97)` | `#1e3042` to `#132130`, frame `#f0d6a266` |
| Divider | `rgba(232,246,255,.18)`, fades at both ends | `#ecd7b430`, full width |
| Stepper body, buttons, value | `rgba(238,248,255,.10)`, `rgba(242,250,255,.22)`, `#9ceee2` | `#142232d4` with frame `#e6cc9d42`, `#263b50`, `#f2cd8c` |
| Toast | `rgba(46,68,98,.94)`, frame `rgba(240,249,255,.28)` | `#22364a`, frame `#f0d6a255` |

## Materials

Layers from back to front. One light and one grain run through a whole theme. Shadows are written as `x y blur`.

### Light

Every screen of Frosted Light has one source. Its place is one number on a scale from −1 (left) to 1 (right), and every haze, glow, rim, highlight and shadow follows from it; nothing has a direction of its own (owner, 26 Dec). Sheets opened over a screen take the light of that screen.

| Screen | Source | Place | x of the light |
| --- | --- | --- | --- |
| Today, project screen, other secondary screens | the window, high on the right | .68 | 80.6 % |
| Projects, Spheres, Menu, sign-in | the low sun of their horizon | .05 | 52 % |

Calculated from the place `a`: x of the light 50 % + 45 % × a; highlight on a "+" and a primary button 50 % + 26.5 % × a, at y 20 %; haze runs from the source, 180° + 66° × a; shadows fall aside by 14 px × a at full strength. Offsets below are written for .68; on the screens with a low sun they are close to 0. Celestial Atlas has no window light: its relief is lit from straight above, and a slow light runs over the foil ([Motion](#motion)).

| Part of the light | Today | Project screen and other secondary screens |
| --- | --- | --- |
| Source | x 80.6 % of the width | same |
| Lies | over the lake, the shore and the stems behind it, under the nearest stem; ends at the edge of the panel | over the sky; ends at the edge of the panel |
| Warm pool | ellipse 55 × 28 % at y 4 %: `rgba(255,233,203,.35)`, gone at 80 %. A second one 42 × 23 % at y 40 %: `rgba(255,225,182,.24)`, gone at 75 % | ellipse 72 × 40 % at y 10 %: `rgba(255,232,202,.30)`, `rgba(212,238,255,.10)` at 48 %, gone at 76 % |
| Beam | 68 % wide, 96 % tall, begins 16 % above the screen, turned −22.4° around its top; `rgba(255,240,218,.18)`, `rgba(214,238,255,.07)` at 44 %, gone at 78 %; blur 16, opacity .54 | same width, turn and blur, opacity .85; 88 % tall, begins 14 % above; `rgba(255,240,218,.15)`, gone at 74 % |
| Shade on the far side | ellipse 68 × 72 % at x 18.7 %, y 54 %: `rgba(16,30,54,.26)`, gone at 72 % | none |
| Cloud Shadow | two lobes `rgba(14,28,50,.36)` and `rgba(18,34,58,.28)`; strength by height: .92 at the top, .85 at 48 %, .18 at 68 %, gone at 88 % | none |
| Shadows | fall 9.5 px to the left at full strength; softness 3.55 % of the width, at least 12: 13.8 at 390 | same |

No shade lies under the day strip of Today: it takes the lightness away from the screen (owner, 26 Dec). Its letters and numbers are white, w500, without a text shadow (owner, 26 Dec).

Projects, Spheres and Menu have no window light and no Cloud Shadow. The light of Projects and Spheres is the warm glow inside the glass under the sun. A soft shade lies on their sky behind the words of the header: Projects ellipse 200 × 44 at 78 / 94, `rgba(32,50,78,.36)`; Spheres 220 × 52 at 88 / 46, `rgba(32,50,78,.32)`; both gone at 78 %.

**Diffuse lake reflection (owner, 26 Dec).** Frosted Light on Today, Projects and Spheres only. Keep the existing horizon, shore and stems. Soften the lake image below the waterline with blur 4, masked from zero at the shore to full at 16, full through 95, zero at 175. This belongs to the artwork, separate from the single panel blur. No added ripple strokes or animated highlights.

From front to back over the landscape, below the treeline and window light. Offsets in px from the waterline, positive downward. Ellipse radii in px, fading from the centre to transparent at the edge.

- All three: at the light source x, 142 × 103 at +32 `rgba(255,230,200,.14)`, then 164 × 57 at −16 `rgba(255,216,183,.29)`.
- Today: sky gradient 160°, transparent at 4 %, `rgba(22,51,86,.31)` at 23 %, transparent at 38 %.
- Projects: 92 × 46 at 79 % / +14 `rgba(21,51,82,.40)`, then 102 × 70 at 46 % / +48 `rgba(175,223,246,.05)`.
- Spheres: 120 × 40 at 51 % / +21 `rgba(15,46,78,.53)`, then 180 × 100 at 33 % / +86 `rgba(164,227,249,.06)`.
- No text shadows on the Projects summary period buttons or Spheres constellation labels.

**Independent reflection layer (owner, 26 Dec).** On Projects and Spheres, composite the reflection above the landscape and below the moving glass. It takes its colours and position from the sky, light and waterline. Keep it separate from both the landscape artwork and the panel fill. The same reflection continues from exposed water under the glass and stays aligned with the shore as the panel moves.

For design studies the reflection can be hidden or replaced. Vary its saturation independently of its shape (width, curvature, extent and mask), opacity and softness. Keep the underlying scene and the glass tint, blur, grain and edge unchanged across trials. The northern reflection follows the curve of the sky reflected in the lake. Shift the warm part toward light aquamarine (185°), soften by 15 px, saturation 1.1, opacity .74. Mask strength from the waterline to the bottom: zero at the shore, .24 at 10 %, full at 29 %, .72 at 58 %, zero at 96 %.

### Grain

A still texture of equal numbers of black and white specks. It never moves with the content and is not animated.

| Theme | Today | Other screens |
| --- | --- | --- |
| Frosted Light | above the bottom bar, including the text, at 28 % strength (owner, 27 Dec); speck .67 px, source opacity 0–5.1 %, 2.5 % on average | on the panel, bottom sheet and bottom bar; speck .67 px (owner, 25 Dec; drawn 1), opacity 0–3.5 %, 1.8 % on average; tile 120 × 120 |
| Celestial Atlas | on the sky, summary, panel and bottom bar; speck 1 px, opacity up to 6.3 %, 1.8 % on average; tile 260 × 260 | on the panel, bottom sheet and bottom bar; as in Frosted Light |

Frosted Light list panels on Projects and Spheres and bottom sheets on every screen use the 120 × 120 texture at 24 % strength (owner, 26 Dec).

### Frosted Light: mist glass

| # | Layer | Drawn as |
| --- | --- | --- |
| 1 | Sky, Today | vertical, by `y`: 0 `#294164`, 119 `#45658c`, 232 `#7899b8`, dawn 310 `#edd0ba`, 328 `#6b8aa9`, 437 `#476688`, 662 `#2e486a` |
| 1 | Sky, Projects | 0 `#2b4366`, 70 `#486990`, 108 `#7fa0be`, dawn 124 `#ecd0b9`, 136 `#7b9ab8`, 240 `#4f7092`, 390 `#3a577a`, 500 `#2c4566` |
| 1 | Sky, Spheres | 0 `#2b4366`, 62 `#486990`, 98 `#7fa0be`, dawn 111 `#ecd0b9`, 131 `#6c8cab`, 328 `#466688`, 593 `#345072`, 780 `#283f5e` |
| 1 | Sky, secondary screens | 0 `#2b4366`, 118 `#486990`, 219 `#7898b7`, 464 `#446385`, 844 `#2a4262`; no dawn, no landscape |
| 2 | Landscape | the same lake on all three screens: shore at y 329 on Today, 128 on Projects, 113 on Spheres; treeline on the waterline, umbel stems at the right edge, aurora, faint stars. Today has four stems: two far ones (blur 1.65), a near one (.86) and the nearest one (.48). On Projects, Spheres and Menu there are two, faint: 32 %, blur 1. Aurora, stems and lights move slowly on Today and, by decision (owner, 22 Dec), on Projects and Spheres |
| 3 | Light, Cloud Shadow | see [Light](#light) |
| 4 | Blur | the picture behind the panel blurred by 16 px once, saturation 1.3 on Today and 1.25 on Projects and Spheres (owner, 26 Dec); on Today three stems are drawn again on the blurred lake: the two far ones, and the near one at 78 %. Secondary screens have no blur layer. Behind a bottom sheet 36 px, saturation 1.2. Behind Menu tiles 17 px, saturation 1.19 (owner, 26 Dec) |
| 5 | Glass body, Today (owner, 26 Dec) | glow at the source: ellipse 90 × 30 %, `rgba(255,240,218,.16)`, gone at 70 %, over smoky blue: `rgba(40,61,91,.74)`, `rgba(40,60,90,.72)` at 20 %, `rgba(42,63,93,.66)` at 45 %, `rgba(40,60,90,.80)` |
| 5 | Glass body, secondary screens (owner, 26 Dec) | the same glow, over `rgba(40,61,91,.72)`, `rgba(40,60,90,.72)` at 45 %, `rgba(40,58,86,.82)` |
| 5 | Glass body, Projects and Spheres (owner, 26 Dec) | over the reflection, from the top `rgba(27,48,74,.56)`, `rgba(27,48,75,.62)` at 35 %, `rgba(32,52,81,.72)` |
| 5 | Bent edge, Today (owner, 26 Dec) | a strip of 10 px along the top edge and its corners shows the lake 34 px further inside, less and less towards the end of the strip; there a thin dark line, 16 %. On the very edge a light of `.12`, `.72` at the source. It fades down the corners like the pearl edge. It is as soft as the glass. It moves with the panel and stands still otherwise |
| 5 | Bent edge, Projects and Spheres (owner, 26 Dec) | Thin 6 px strip following the rounded top. Sample the lake and the independent reflection together, shifted inward along the normal by 18 × (1 − t)² px, where t is the distance from the rim divided by 6. Opacity is .64 × (1 − t)^1.25 × ny^1.65, where ny is the vertical component of the inward unit normal. A narrow warm highlight faces the sun. Fade down both corners. The refracting layer is at 60 % opacity. Outside the arc the background continues uninterrupted. Recompute the sampled area as the panel moves. |
| 6 | Nearest stem, Today | in front of the glass and of the sheen, sharp (.48), 42 % (owner, 26 Dec); the text of the list lies over it. The fireflies stay above the panel |
| 6 | Sheen | under the top edge at the source: Today ellipse 68 × 24 %, `rgba(255,244,228,.16)`, `rgba(212,238,255,.05)` at 55 %, gone at 78 %; secondary screens 68 × 22 %, gone at 76 %. None on Projects and Spheres |
| 7 | Pearl edge, Today and secondary screens | 1.25 px along the top edge, thinning out in the rounded corners; the sides have no line (owner, 25 Dec; drawn as a ring). Brightness runs around the panel from 44.9°: warm `rgba(255,250,240,.92)` facing the light, `rgba(244,250,255,.54)` 36° further, `rgba(220,240,255,.06)` at 84°, cool reflection `rgba(182,222,252,.22)` at 178°, `.04` at 232°, `rgba(244,250,255,.46)` at 322°. On secondary screens .50 and .44 instead of .54 and .46 |
| 7 | Thickness, Today and secondary screens (owner, 26 Dec) | inside the panel: line 1 px `rgba(255,250,240,.34)` under the top edge, light bevel `0 7 9 −6 rgba(255,244,226,.42)`, dark line `0 17 16 −13 rgba(14,28,52,.50)`, on secondary screens .45 |
| 7 | Edge, Projects and Spheres | even top line 1 px `rgba(245,248,255,.34)`, no ring, inside `0 8 10 −9 rgba(202,235,255,.35)` (owner, 26 Dec) |
| 8 | Panel shadow (owner, 26 Dec) | Today `−3.3 −3 10 rgba(12,26,48,.34)` and `−7.1 −10 22 rgba(10,22,42,.26)`; secondary screens .30 and .22; Projects and Spheres `0 −5 16 rgba(11,25,48,.21)` |
| 9 | List edges | the text itself fades. Today: 6–32 px at the top, 22 px at the bottom. Projects and Spheres: 0–14 px at the top only. Project screen: 0–14 and 18 px. A painted 32 px strip lies above the bottom bar; on `Timeline` it is 76 tall while the pill `↓ Now` stands on it |
| 10 | Bottom bar | opaque, top line `rgba(255,255,255,.15)`, Today `.16` |

### Celestial Atlas: engraved chart paper

| # | Layer | Drawn as |
| --- | --- | --- |
| 1 | Night paper | diagonal gradient. Today `#101b2c`, `#1c3244`, `#14263c`, `#101a2d`; other screens `#0e1929`, `#192d40` (45 % on Projects, 42 % on Spheres, 50 % on secondary screens), `#101b2b` |
| 2 | Engraving | Bear on Today, about 189 × 107 at x 130–319, y 35–142; Swift on Projects at x 195–372, y 20–120; star chart on Spheres; gold strokes from `#b88950` to `#f7ddb0`; faint astrolabe arcs; gold dust. Secondary screens have none |
| 3 | Panel paper | opaque diagonal gradient `#213344` to `#142231`; Today `#26394a` to `#162535`. The grain lies on it |
| 3 | Paper under the day strip | lies over the engraving of the sky and over its grain |
| 3 | Paper of the day summary | continues behind the rounded corners of the panel |
| 4 | Lines on the paper | faint engraved lines over the grain. Today: circles of an astrolabe with radii from 99 to 321 around 447 / 278 of the panel, 14 %. Projects: a circle 196 and a dashed one 286 around 328 / 110, and a line across. Spheres: 188 and a dashed 276 around 320 / 120, and a line. Both `#e8cd9a` at 7 %. Day summary: circles around the dial, 42 %. Secondary screens have none |
| 4 | Brass edge | 1 px on top, `#f0d6a294`; Today `#eedbb297` |
| 5 | Panel shadow | `0 −2 4 #010e1c99`, `0 −8 18 #020c1840`; Today `0 −2 3 #010f1d88`, `0 −7 16 #020c1833` |
| 6 | Bottom bar | opaque ink, top line `rgba(255,255,255,.15)`, Today `.14` |

No blur and no transparency in the Atlas panel.

### Edges and shadows of parts

Fills are in [Colors](#colors). A top line is the first 1 px of the part itself, on its very edge; a part without a frame has nothing outside this line.

| Part | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Handle of the panel | `rgba(205,228,248,.44)`, `rgba(248,253,255,.96)` in the middle | brass `#a37846`, `#ffefc2`, `#c9985c`; Today: raised by `0 1 2 #07101bc4`, top line `#ffffff55` |
| Spark on the panel edge | 1 px, 44 % of the width, `rgba(235,248,255,.65)` in the middle; runs to the right while the panel is pulled | same, `#fff0c778` |
| "+" | shadows `−1.9 2 4 rgba(12,24,46,.34)` and `−8.1 8 13.8 rgba(8,18,36,.48)`, rim 1.4 px lit from the source | secondary screens `0 3 12 rgba(5,12,22,.45)`; Today, Projects and Spheres none |
| Primary button | `−1.7 2 4 rgba(12,24,46,.32)` and `−6.2 7 13.8 rgba(8,18,36,.40)`, top line white; brightest at x 68 %, y 20 % | `0 3 10 rgba(5,12,22,.42)` |
| Secondary button | top line `rgba(246,252,255,.18)` | same, with a frame |
| Card | top line `rgba(246,252,255,.26)`, Projects .28 | pressed in: inner `0 2 5 rgba(5,12,22,.45)`; on Projects also a light upper frame `#f0d49e62` |
| Field | top line `rgba(246,252,255,.16)` | same, with a frame |
| Large field that takes the caret by itself: Quick add, note editor | frame 1 px `rgba(246,252,255,.30)` instead of the line of the accent color (owner, 25 Dec) | frame `rgba(230,203,153,.50)` (owner, 25 Dec) |
| Segmented thumb | top line `rgba(255,255,255,.24)`, shadow `0 2 6 rgba(6,16,30,.22)` | same |
| Chosen chip | ring 1 px of the progress color | same |
| Switch | track pressed in `0 1 3 rgba(6,14,26,.34)`; knob `0 2 5 rgba(6,14,26,.35)` | same |
| Selected day of the strip | frame `rgba(255,255,255,.88)`, `−1.7 2 6 rgba(12,26,48,.34)`, inner warm light `1.3 1 4 rgba(255,250,240,.46)` | brass coin with a dark ring 3 px `#162134` inside a frame `#ffdf9f` |
| Photo of the day | outline 1 px `rgba(244,251,255,.42)`; `−1.7 2 4 rgba(10,22,42,.34)` and `−5.5 7 10.8 rgba(10,22,42,.42)` | set into the paper: outline `#dcb98755`, `0 −1 2 #050e19`, light below `#ffffff22` |
| Project cover | `−3.3 6 18 rgba(10,22,42,.36)`; the lower 70 % darkens to `rgba(12,24,42,.82)` | same |
| `↓ Now` | `rgba(48,72,104,.94)`, frame `rgba(240,249,255,.36)`, `0 4 14 rgba(12,24,44,.32)` | `#283d51`, frame `#ffdfb062`, `0 2 10 #030e1e88` |
| Star of "Now" | glow 7 px `rgba(255,214,166,.88)` | glow 5 px `#fabe66ad` |
| Bottom sheet | outside `0 −3 14 rgba(11,25,48,.19)` and `0 −16 42 rgba(5,16,34,.34)`. Inside top line `rgba(245,248,255,.38)`, light bevel `0 6 7 −6 rgba(202,235,255,.36)`, dark line `0 10 9 −8 rgba(18,34,56,.24)` (owner, 26 Dec), screen behind `rgba(6,14,28,.54)` | `0 −14 44 rgba(4,12,24,.48)`; screen behind the same |
| Toast | `0 12 30 rgba(4,12,24,.45)`, top line `rgba(246,252,255,.22)` | same |
| Active tab | glow 12 px `rgba(176,220,252,.55)` | none |
| Text over the picture | Today header `0 2 10 rgba(20,36,60,.36)`, the years of Projects also `0 1 3 rgba(20,36,60,.50)` (owner, 26 Dec), list `0 1 4 rgba(18,34,56,.34)`; titles of Projects and Spheres `0 2 12 rgba(24,40,66,.26)` | titles of Projects and Spheres `0 1 8 rgba(8,18,34,.45)` |

**Reduce Transparency:** light, Cloud Shadow, blur, sheen, pearl edge and bent edge go; the tiles of Menu are plain dark cards; the Frosted panel is solid `#385174`, cards on Projects `#425e84`, "+" `#eaf4fc`. **Reduce Motion:** light, glass and grain stay, Cloud Shadow stops.

Instruments of the summaries are described with their screens: bar of light and dial on [Today](#today), halo and sextant on [Projects](#projects), light veil and star chart on [Spheres](#spheres).

## Other phone sizes

- Text, rows, buttons and gaps keep their size on every phone. Only widths stretch: content fills the screen minus the 20 px margins.
- The artwork scales with the width.
- A taller screen shows more of the list; the panel starts at the same height.
- Narrow phones shrink these parts only:

| Width | Changes |
| --- | --- |
| up to 375 | dial 124; Timeline thread at x 30.5, text at x 49 |
| up to 345 | title 36 on Today, 32 on Projects, 30 on Spheres; dial 114; sextant 134 × 76, halo 88; feeling stops 23; Timeline thread at x 25.5, text at x 42; bottom bar labels 13 |

- The photo of the day has its own sizes, see [Today](#today).
- On a low screen the panel starts higher. Today, below 712 px: F 166, A 188, bottom bar 54. Below 640 px: Projects 92, Spheres 76, bottom bar 52.

## Complete screens

Screens measured element by element. A section is complete when it answers all of these for both themes: geometry, type, labels, colors, materials (light, grain, edges, shadows), every state including the empty one, taps, motion, Reduce Motion, narrow and wide phones. A new screen gets its section here before it is built.

### Today

One day: what is planned, what is done, and a summary behind the list. The header, the day strip, Timeline and the summary come from the theme mockups. The other four groupings come from the layouts; the theme mockups do not draw them, so their look was drawn anew and accepted (owner, 24 Dec).

**Structure, top to bottom:** title and Inbox, date · day strip · panel with the handle, the grouping row and the list · bottom bar. When the panel is pulled down, the day summary appears between the strip and the panel.

**Header and day strip**

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Date line | y 64, 13.5/18, chevron after it | y 69, 13/18 |
| Inbox icon | 20 × 20, x 350, y 23, stroke 1.55 | same |
| Day strip, closed | y 122, x 16, width 359; weekday 12/16 | y 160 |
| Day strip, summary open | does not move | rises to y 122 |
| Week | Monday to Sunday, always one whole week; the selected day does not move to the centre (owner, 24 Dec) | same |
| Day circle | 30, number 15; y 141–171, 19 above the panel | y 179–209, 15 above the panel |
| Plan dot | 3.5, 6 below the circle, glow 6 | 3, 6 below the circle |
| Day with a photo | the photo fills the circle under a dark veil, as in the month calendar | same |

**Grouping row.** Starts 38 below the panel top, 40 tall. Six icons 20 × 20, stroke 1.55, spread evenly from x 20 to x 370; the icon of the current grouping carries its name, 13/17.5, gap 8. A 1 px rule closes the row: F fades at both ends, A runs the full width. The filter stands last and is hidden in Timeline.

**Labels**

| Place | Text |
| --- | --- |
| Handle | `Day summary`; summary open: `Back to timeline` in Timeline, `Back to the day` in the other groupings (owner, 24 Dec) |
| Groupings | `Parts of day`, `Projects`, `Spheres`, `Now / Later`, `Timeline` |
| Parts of the day | `Morning`, `Day`, `Evening`, `Any time` |
| Filter | sheet `Show` with `All`, `Tasks`, `Habits`, `Notes`; a filter other than `All` is written under the name of the grouping |
| Task row | `Note`, `Hide`; `+ Now`, `In Now` |
| Empty `Now` | `Drag here from Later` |
| Group without a project | `No project` |
| Time of a habit | `12 / 20 min` |
| Running timer | `18:04` |
| Return to the present | `↓ Now · 11:40`, `↑ Now · 11:40` |
| Empty day | `Nothing planned for this day.` and below it `Add a task with +, or pull one from Inbox.` (owner, 24 Dec) |

**Timeline**

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Thread | 1 px, centred at x 34.5; `rgba(232,246,255,.32)` | `#a9c2cf66` |
| Node, small node | 7 × 7 `#eef6fc`, 4 × 4 `#95afc4` | `#e5e8e7`, `#96aebb` |
| `Now` | star 19 `#fff5e4`; text 15/20 w500 `#ffebd2`; line `rgba(255,232,202,.52)`, fades to the right | star 18 `#ffe9b5`; `#ffe4ac`; line `#ffdfa987` |
| Time | 13/20 at x 55, `#dbe8f5` | same, `#dbe3e9` |
| Note | 18.5/25 w400 ls −0.15, `#ffffff` | Georgia 19/25.5, `#f7f0e5` |
| Task | 40 tall; checkbox 19 at x 55, text 16/21 at x 84 | same |
| Task with a time | the time at x 55 as in `Time`, then the checkbox, 10 after it, and the text, 10 after the checkbox; a small node on the thread (owner, 25 Dec) | same |
| Completed line | 34 tall, 15/20, `#cde0f0`; time `#cfe0ef`; `✓` 13 `#bdd4e8` | `#b0bec9`, `#b8c5cf`, `#a6bbc9` |
| Habit in the stream | week dots 12 ls 2 beside the name, `#9ceee2` | `#ade1d0` |
| `↓ Now` | pill 13, padding 8 × 16, r 22, 10 above the bottom bar | padding 9 × 16, text `#ffeac4` |

- Past above `Now`: completed tasks at the time they were completed, notes at their time. Ahead: under the label of each part first its appointments by time, then its other open tasks. An appointment whose time has passed stays below `Now` until it is done (owner, 25 Dec); `Any time` stands below the thread.
- Opens with `Now` and the next appointment in view. The pill appears when `Now` leaves the screen.

**Rows of the other groupings** (owner, 24 Dec: sizes of the layout, type and colors of the theme)

| Element | Geometry |
| --- | --- |
| Heading of a part | 11/16 w500 ls 1.6 caps, accent color at 92 %; the first at 92 below the panel top, 18 above and 4 below. No counter and no `+` |
| Heading of a project or a sphere | the same with a dot 7 of its color, gap 8 |
| Row | at least 58 tall, padding 7 vertical, no divider between rows |
| Checkbox | 19, line 1 px, at x 20; touch area 44 × 44 |
| Title | x 52, 16/21; up to two lines, never cut by the controls |
| Caption | 3 below the title, 13/17.5: dot 7, project (without a project the sphere), 12 to `Note` with an icon 14. In `Projects` the caption names the sphere, in `Spheres` the project; outside `Parts of day` the part of the day follows after a middle dot. A time takes the place of the part and is shown in every grouping: `Home · 14:30` (owner, 25 Dec) |
| Note, unfolded | 14/20 under the caption, 10 from a line 2 px wide; the checkbox and the timer button stay beside the title |
| Spent time | 12, before the timer button |
| Timer button | triangle 20 at the right edge, touch area 44 × 44 |
| Running timer | pill 32 tall, padding 12, r 16, pause sign 12 and time 14 in the progress color on the same color at 17 % |
| `+ Now`, `In Now` | 32 tall in a 44 touch area, 13, padding 10; `In Now` w500 on the fill of a chosen segment |
| Yes/no habit | square 21, r 7, line 1.5 px of the habit color; done: filled, dark tick 13 |
| Count habit | icon 22 on the left; stepper on the right: pill 38 tall, buttons 30, sign 17, value 14 w500 at least 38 wide |
| Time habit | icon 22 on the left; `12 / 20 min` 13 and the timer button on the right |
| Week of a habit | 4 below the name: for yes/no the icon 17 first, then seven dots 7, gap 5. Today has a ring 1 px, 2 px outside |
| `Now` | the card of the theme, 8 wider than the list on each side, padding 12 / 12 / 6, 18 below; scrolls inside when taller than 160; grip of six dots 16 × 18 at the right |
| `Later` | titles at 69 % |

**Day notes.** The last block of the list in every grouping except Timeline, where notes stand in the stream.

| Element | Geometry |
| --- | --- |
| Heading | `DAY NOTES` as a heading of a part, 22 above; `+ Note` 14 at the right edge, accent color, touch area 44 tall |
| Note | time 13 in a column 46 wide, gap 10; text 15/22 at x 76; 11 above and below, 1 px rule between notes |
| No notes | `No notes for today yet.` 14/20 in caption color; another day `No notes for this day.` (owner, 24 Dec) |

- Newest first, each note in full with its line breaks. The block is always there, also on an empty day (owner, 24 Dec).
- Filter `Notes` leaves only this block; `Tasks` and `Habits` hide it.

**States of a row** (from the layout; colors of a done row from the theme)

| State | Look |
| --- | --- |
| Done | checkbox filled with the progress color, inner ring 4 px (F `#324c6e`, A `#23374b`); only the title is struck through; text F `#c4d8ea`, A `#b5c3cf`; no timer button, spent time stays |
| Moved from another day | no mark and no count |
| Long title | two lines, the row grows |
| Habit goal reached | count: stepper body in the habit color at 17 %, value in the habit color, icon filled. Time: value in the habit color |
| Dot of a day: done, part, nothing, ahead | habit color; left half of the dot; `rgba(220,236,252,.28)`; outline only |
| Dragged | rises above the list; hold to pick up |
| Part without rows | hidden; appears while a row is dragged (owner, 24 Dec) |
| Empty day | text centred, 16/21 and 13/17.5, 110 below the grouping row; no picture (owner, 24 Dec) |

**Day summary**

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Lies on | the landscape; shade on the left `rgba(28,46,72,.54)`, `.38` at 48 %, `.14` at 68 %, gone at 82 % | paper `#21384b`, `#172b3c` at 57 %, `#112332`; top line `#e1be795e` |
| Caption `Day summary` | x 22, y 200, 10.5 w500 ls 1.8 caps, `#e0f0ff` | y 199, 11 ls 2 caps, `#e3cda9` |
| Photo of the day | x 22, y 222, r 14, 12 to the text; 88 × 88 (owner, 24 and 25 Dec); drawn 64 | y 235, r 10; 88 × 88 (owner, 24 and 25 Dec); drawn 66 |
| Mood | x 122, 22/24 ls −0.2 | Georgia 22 |
| Energy `7 / 10` | 13.5/18 `#dceaf7` | 14/19 `#d4dce0` |
| Facts `4 tasks · 2 habits` (owner, 23 Dec) | third line, 3 below the energy, 13/18, caption color (owner, 24 Dec) | same |
| Waterline | y 329, between the photo and the total | — |
| Total | y 332, 24 w300 ls −0.4; `tracked` 13 `#cce0f2` beside it | in the dial |
| Time by sphere | bar of light, y 366, 230 × 4 | dial 134 × 134, x 239, y 201 |
| Sphere rows | from y 378, 28 tall, x 22–252; dot 7, 8 to the name 14 `#eef5fc`, value 13.5 `#dce8f4` | from y 342, 31 tall, full width; star 11, 8 to the name 15, value 15 `#eef2f5` |
| Rule between rows | `rgba(232,246,255,.24)`, `.06` at 82 %, then gone | `#ecd7b432` |
| `N more spheres ⌄` | 13.5 `#d4e3f2`, dots 5.5, gap 3; sum 13 `#c6d8e8` | 14 `#dfd0b4`, stars 7, gap 3; sum `#cfd8e0` |
| Stage reached that day | one more row: `Sleeves finished` and the project on the right (owner, 24 Dec) | same |

- Up to three spheres are listed. From four: the two largest and `N more spheres`; a tap unfolds all of them and shows `Show fewer ⌃`.
- A tap on the total replaces the spheres with the tasks of the day and their time, in the same rows without dots; the last row reads `5 min in parallel` when timers overlapped (owner, 24 Dec). Another tap returns the spheres.
- The panel moves down by one row for every added row: F 28, A 31.

**Empty summary**

| Part | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Photo slot | dashed 1 px `rgba(232,246,255,.58)`, fill `rgba(42,64,94,.46)`; `+` 18 w300 and `Photo` 12 `#eaf4fd` | `#e6c99875`, `#10203066`; `+` 17 `#f0d8ab`, `Photo` 12 `#e0cea9` |
| `No mood yet` | 18.5 `#dceaf7` | Georgia 19 `#ccd8e2` |
| `Energy —` | `#bdd2e6` | `#a8bac8` |
| `0 min tracked` | `#dceaf7`; the bar is one line `rgba(206,225,244,.22)` | `#dce4ec`; the dial is one ring `#c1b58a2c`, 3.5 wide, star `#cbb99488` |
| Facts, spheres, stage | absent | absent |

**Colors.** Everything not listed follows [Colors](#colors).

| Part | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Title | `#ffffff` | `#faecd6` |
| Date, its chevron | `#e4f0fb`, `#d0e8fc` | `#f7f0e5`, `#ebd1a6` |
| Days | `#edf4fb` | `#f3f0e9` |
| Selected day | ring of light | fill `#e4c290`, number `#172237` |
| Plan dot | `#e4f4ff` | `#ffdfab` |
| Handle caption | `#e3eef8` | `#ebdec3` |
| Grouping icons, current | `#e2ebf6`, `#e6f4ff` | main text, `#ffedc9` |
| Rule under the row | [Divider](#colors) | `#ffffff24` |
| Checkbox | `#e4f1fa`, done `#9ceee2` | `#dfeaf1`, done `#ffdb99` |

**Instruments**

| Instrument | Drawn as |
| --- | --- |
| Bar of light (F) | one piece per sphere, as long as its share of the total, gap 3, r 4, in the color of the sphere with a glow 6 of the same color |
| Dial (A), field 180 drawn at 134 | disc r 85 `#15293b` with a `#071827` line, shadow `0 1 0.4 #010f1f`; rim r 86, 1 lower, `#afc7c34a`; brass ring r 82 `#c7ad7a70`; 90 ticks at r 75, 1 wide and 5 long, `#9ba8ac99`; inner ring r 56 `#c1b58a44` |
| Dial, arcs | r 65, 4.5 wide, flat ends, from the top clockwise, the color of the sphere from light to dark; gap 2.8°, from four spheres 3.6°; shortest arc 2.5°. A point r 2.4 `#ffdb9e` marks the start |
| Dial, centre | `✦` 18, total Baskerville 20.5 (18 from ten characters), `tracked` 15, all `#fae2b4` |

The summary has no frame, no card and no blur of its own. Light, grain, glass, paper and shadows are in [Materials](#materials).

**Taps and gestures**

| Action | Result |
| --- | --- |
| Handle: pull or tap | the summary opens and closes |
| Date | the month [calendar](#calendar) |
| Inbox icon | the Inbox sheet |
| Day of the strip | that day; a swipe moves by a whole week |
| Photo or `+ Photo` | the sheet of the [photo of the day](#photo-of-the-day); the photo is managed only here |
| Mood and energy | the sheet of the day state |
| Grouping icon | switches at once, the list keeps its place in each grouping |
| Checkbox | done, the row stays where it is |
| Title | the task sheet or the habit page |
| `Note` / `Hide` | unfolds the note in the row |
| Timer button | starts the timer; on a running one, pauses it |
| `−`, `+` | one unit; the value opens the exact amount |
| `+ Note`; a day note | the [note editor](#note-editor) with a new note for the shown day; the same with this note |
| `+ Now` / `In Now`, grip | adds to `Now` or takes out of it; the grip also drags |
| Hold a row | drags it to another part, project or sphere |
| `Today` in the bottom bar | from another day returns to today (owner, 24 Dec); the header has no button for it. The calendar has its own `Today` |

**Motion.** Panel, caption, bear and presses follow [Motion](#motion). Only here:

| Movement | Value |
| --- | --- |
| Breeze (F) | every 20–38 s, 9.4 s long |
| Row done, note unfolded | 180 ms (owner, 24 Dec) |
| Reduce Motion | the panel settles at once, the landscape is one still frame |

**Phones.** General rules are in [Other phone sizes](#other-phone-sizes).

| Width | Photo of the day (owner, 24 Dec) |
| --- | --- |
| 376 and more | 88 |
| 346–375 | F 88 · A 78; drawn 58 and 60 |
| up to 345 | F 78 · A 60; drawn 54 |
| low screen, below 712 px | F 46 · A 53, as drawn |

### Projects

All projects of a year: the ones in focus as large covers, the active ones as cards, the rest in three closed shelves. The theme mockups draw the header, the summary, the shelves and the rows; the gallery, the two columns and the card texts come from the layout. The application returns to them (owner, 24 Dec).

**Structure, top to bottom:** title · years · panel: handle, `In focus`, `In progress`, `+ New project`, `Frozen`, `Completed`, `Archive` · bottom bar. When the panel is pulled down, the projects summary appears between the years and the panel.

**Header**

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Years | words at y 60, 24 tall, 15, gap 16; `rgba(244,250,255,.94)` (owner, 26 Dec); selected w500 `#ffffff` with a line 1.5 px | control at y 62, 170 × 32, r 10, fill `#142232d4`, frame `#e6cc9d42`; cells 24 tall, 13, padding 5 × 10, r 7, gap 2; selected fill `#263b50` |

**List**

| Element | Geometry |
| --- | --- |
| Section heading | 11/16 w500 ls 1.6 caps, accent color at 92 %; the first at y 164. Count 12 at the right edge, caption color |
| In focus | gallery at y 190; cards 328 × 174, gap 10, one card per swipe; the next one looks in from the right edge |
| Cover of a focus card | 119 tall; body 55 (owner, 24 Dec) |
| In progress | heading 16 below the gallery, cards 25 below the top of the heading; two columns, gap 10, card 170.5 × 160, cover 105 |
| Card | r F 18 · A 10; body padding 8 / 10 / 9; title 15/19, F w500 ls −0.15 · A Georgia w400; caption 12/16, 3 below. Both are one line with an ellipsis |
| Star | 22 × 22, 8 from the corner of the cover, `✦` 11, accent color on `rgba(16,30,52,.54)`; focus cards only |
| Cover without a photo | a [plate](#plate-of-a-project-without-a-photo) |
| `+ New project` | row 44 tall, 6 below the cards, 14, accent color; not on a past year. See [Boards of the years](#boards-of-the-years) |
| Shelves | directly below that row, on a past year 14 below the cards; 42 tall each, 1 px rules; arrow 13 in a 12 wide column, gap 9, name 14, count 13 at the right edge |
| Open shelf | content 21 from the left; row 49 tall: name 13.5/18, caption 12/16 1 below; `Restore` or `Resume` 12.5, padding 4 × 8, r 10, progress color. Texts: [Shelves of a year](#shelves-of-a-year) |
| Row (filter, future year) | 61 tall, padding 11, 1 px rule on top; icon tile 40 × 40, r F 15 · A 7, glyph 19; name 15 w500, 12 from the tile; caption 12.5/17, 2 below; at the right a note 12 (filter) or the star and `×` (future year) |

**Labels**

| Place | Text |
| --- | --- |
| Handle | `Projects summary`, open: `Back to projects` |
| Headings | `In focus`, `In progress · 2026`, `Awaiting attention`, `Planned for 2027` |
| Shelves | `Frozen`, `Completed`, `Archive` |
| Caption of a card | stages, then one signal: `2 of 4 · Due 31 Dec`, `1 of 3 · No next step`, `1 of 3 · Quiet 16 d`, `2 of 4 · 2 d ago`; `No stages yet`; a focus card without stages `Health · 4 active days`, counted over the last 7 days (owner, 24 Dec) |
| Order of signals | deadline, no next step, quiet for more than 14 days, last activity; one only (owner, 24 Dec) |
| Caption of a row | `Family · 1 of 3 stages`; note `No next step`, `Quiet 16 d` |
| Filter | notice `Showing 2 awaiting attention`, button `Show all` |

**States**

| State | Look |
| --- | --- |
| Nothing in focus | the section and its heading are absent, `In progress` moves up |
| No active projects | `In progress · 2026` stays with one line `No active projects this year.` 14/20 in secondary text (owner, 24 Dec) |
| Signal that asks for attention | `Due …`, `No next step` in the attention color; `Quiet N d` and `N d ago` stay in secondary text |
| Overdue | `Was due 3 Dec` in secondary text, no count of days |
| Shelf with no projects | absent (owner, 24 Dec) |
| `Awaiting attention` on | notice 31 tall under the handle, r of a card, ring 1 px of the attention color; text 12.5, `Show all` 12 underlined. The list becomes rows under the heading `Awaiting attention` |
| Past year | `Completed` is open |
| Future year | rows under `Planned for 2027`; empty: `2027 is open`. See [Boards of the years](#boards-of-the-years) |

**Projects summary**

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Lies on | the landscape, no plate; padding 6 / 20 / 10 | the paper of the header, same padding |
| Structure | signals x 20, width 194; gauge x 228, width 142; 14 px and a vertical divider between them; the year line below | gauge on top, below it a ledger with 1 px rules, then the year line |
| Heading `Where time goes` | absent | y 134, 10.5/15 w500 ls 1.8 caps |
| `7 d`, `30 d` | words at y 130, 11.5, gap 12; selected w500 `#ffffff` with a line 1.5 px, other `rgba(222,238,252,.78)` | control 88 × 30, x 281, y 126, r 10; cells 24 tall, 12, r 8 |
| Gauge | halo 102 × 102, x 255, y 156 | sextant 158 × 88, x 212, y 160 |
| Toward goals | `6 h 40 min goals` 11/14, y 263; time w500 in the progress color | `6 h 40 min` Baskerville 23, y 161, accent; `Toward goals` 12 below it |
| Routine | `4 h 15 min routine` 11/14, y 278; time w500 `#ffffff` | Baskerville 19, y 209, main text; `Routine` 12 |
| Nearest deadline | y 142: label 11, name 15.5/19 w500 `#ffffff`, stage dots 5.5 gap 4, `12 d left · 31 Dec` 12 | row 67 tall, y 257: label 10/13 w500 ls 1.4 caps, name Georgia 16/19.5, dots; right `12 d left` 13 w500, `31 Dec` 11.5 |
| Awaiting attention | y 211, 68 tall: label `Awaiting attention ›` 11, `2 projects` 15.5 w500, reasons `1 no next step · 1 quiet >14 d` 12 | row 67 tall, y 324, same texts in the type of the ledger, `›` 18 at the right |
| Its state `on` | warm glow `rgba(255,208,171,.24)`, 280 × 88, centred at x 35 %, gone at 80 % | row 8 wider on the left, `rgba(240,169,132,.14)` fading to the right, line 2 px of the attention color on the left |
| Year line | y 310, 12/16: `2026 · 142 h · 4 active · 1 frozen · 2 done`, the year w500 `#ffffff` | y 398, same |
| Beads | one per project, 6, gap 4: active `#9ceee2` glow 6, frozen `#9eb4cb`, done `#b8ecc8` | active `#f2cd8c`, frozen `#7e93a8`, done a star 8 `#f2cd8c` |
| Stage dots | reached `#9ceee2` glow 6, ahead `rgba(220,236,252,.28)` | reached `#f2cd8c`, ahead the same as F |

**Summary of another year and empty parts**

| Case | Content |
| --- | --- |
| Past year | `Year summary · 2025` 10.5 caps at y 126; `3 projects completed · 118 h total` 15.5 w500 at y 149; `Completed shelf is expanded below for review.` 12; the year line. No gauge, no signals. Panel at F 246 · A 240 |
| Future year | `Planned horizon · 2027`; `2 ideas sketched for 2027 · nothing active yet`; `Open any planned project below to set its first step.`; the year line. Panel at F 246 · A 240 |
| No deadline ahead | label `Latest milestone`, the last stage reached and its date |
| Nothing awaits attention | the block is absent; the panel rises by its height (owner, 24 Dec) |
| No time logged | the gauge shows its empty track, `0 min` in both lines, no share (owner, 24 Dec) |

**Instruments**

| Instrument | Drawn as |
| --- | --- |
| Halo (F), field 120 drawn at 102 | pool of light r 51: `rgba(156,238,226,.16)`, `rgba(216,240,255,.07)` at 70 %, gone at the edge; track r 44, 5.2 wide, `rgba(232,246,255,.18)` |
| Halo, share of goals | from the top clockwise, 5.2 wide, round ends, `#e0fffb`, `#9ceee2` at 52 %, `#78d4da`, with a glow of blur 3.4; at its end a white spark of four rays, 6.5, with a point 2.6 |
| Halo, routine | the rest of the circle, 2.1 wide, `rgba(234,246,255,.52)`, 3.5 free on both sides |
| Halo, centre | `61%` 24 w300 ls −0.5, `on goals` 10.5 `#cfe4f7` |
| Sextant (A), field 164 × 90 drawn at 158 × 88 | half circle around (82, 80): outer line r 70 `#e6cb99` at 22 %, inner r 53 at 20 %, scale r 62 at 28 %; 25 ticks, every sixth longer and brighter (62 %, 1 px; others 24 %, 0.65 px); shadow `0 1 0.5 #020c18` |
| Sextant, share of goals | arc r 62 from the left, 4.5 wide, `#c69859`, `#ffe7b6` at 48 %, `#d5a664`; the rest is routine, 4.2 wide, `#7d95ab` at 58 % |
| Sextant, pointer | dashed line 2 / 2 `#ffefc8` at 55 %, knob r 3.1 `#fff2d2` with a line `#162436`, axis r 2.2 |
| Sextant, centre | `61%` Baskerville 21, `on goals` 10.5 `#9fb2c4` |

**Taps and gestures**

| Action | Result |
| --- | --- |
| Handle: pull or tap | the summary opens and closes |
| Year | the board of that year; the summary changes with it |
| Card, name in a shelf | the project |
| Star | takes the project out of focus or puts it back, with `Undo` |
| Hold a card | reorders it |
| Shelf | opens and closes in place |
| `Restore`, `Resume` | returns the project to active, with `Undo` |
| `7 d` / `30 d` | another period, without closing |
| Nearest deadline | the project |
| `Awaiting attention` | filters the list; a second tap or `Show all` removes the filter |

**Motion.** The panel follows [Motion](#motion). Shelf arrow turns by 90° in 160 ms. The gauge does not animate on its own. With Reduce Motion the panel settles at once.

#### Plate of a project without a photo

Takes the place of the photo everywhere: on a card and at the head of the project. The whole section: owner, 24 Dec.

| Element | Geometry |
| --- | --- |
| Size, radius, frame | those of the photo it replaces |
| Icon | the icon of the project, stroke 1.45, F `#ffffff` · A `#f2cd8c`, shadow `0 1 5 rgba(14,28,50,.5)`; on a card 24 at 10 / 10, at the head 30 at 14 / 14 |
| Darkening | at the head only: from 34 % of the height down to `rgba(16,30,52,.58)` |
| Crop | drawn on a field 351 × 132; a card shows the right part of it |
| Choice | one of the four of the theme, taken from the identity of the project: looks random, never changes, the same on every device |
| Drawing | code, not pictures; it does not move |

| Frosted Light | Drawn as |
| --- | --- |
| Dawn over the lake | `#567aa1`, `#8fafc8`, dawn `#ecd0ba` at 60 %, water `#7f9dba` to `#4a6b90`; far shore `#38557b`; path of light under a warm pool at the right |
| Umbels | `#7d9dbb` to `#3f5f86`, warm pool at the top right; four stems `#1d3454`, sharp in front and blurred by 0.9 and 2.6 behind |
| Aurora | `#2b4366` to `#55789c`; two ribbons blurred by 9, `#9ceee2` at 62 % and `#c9b8f2` at 50 %; stars and three sparks |
| Light on the water | `#86a5c0` to `#38567c`, warm pool at the top right; short strokes `#fff3e0`, longer and paler towards the viewer |

| Celestial Atlas | Drawn as |
| --- | --- |
| Paper of all four | `#1b3145`, `#1f364a` at 55 %, `#132335`; lines in brass `#b88950`, `#f7ddb0`, `#c0935a`, 0.6–1 px; stars `#ffe9bd` |
| Astrolabe | rings around one centre at the lower right, a scale of 120 ticks, two hands, an ellipse |
| Constellation | eight stars on a thin line over a faint grid |
| Chart lines | seventeen waves that rise to a hill under one star and fade to the left |
| Moon | a crescent with engraved shade, a dotted ring, a path with two stars |

### Spheres

The list of life spheres with a full-screen summary behind it, Stars: how many active days each sphere had and how it felt.

**Structure, top to bottom:** title and period · activity hairline · panel: handle, one line about the list, one row per sphere · bottom bar. When the panel is pulled down, only its handle stays above the bottom bar and the summary fills the screen.

**Header and list**

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Period | right edge at x 370, y 20; range 13.5/18; arrows 24 × 24, sign 17, no frame | in a frame 138 × 28, y 18, r 10, fill `#142232d4`, line `#e6cc9d42`; arrows 20 × 20 |
| Arrow that cannot be used | 34 % | same |
| Activity hairline | y 87, 3 tall, r 3, gap 3; one piece per sphere, as long as its active days, in its color with a glow 8; track `rgba(24,42,68,.38)`, shadow `0 1 6 rgba(16,30,52,.28)` | y 87, 3 tall, gap 2, no glow; track `rgba(220,236,252,.14)` |
| Hairline without activity | one line `rgba(220,236,252,.18)` | same |
| Line above the list | y 148, 12; the number of spheres on the left, `Personal context` on the right; caption color | same |
| Row | 70 tall, padding 14 vertical, first at y 174 | same |
| Icon | circle 38: `rgba(238,248,255,.18)`, `.03` at 68 %, then gone; glyph 20, stroke 1.75, color of the sphere, glow 6 `rgba(200,236,255,.35)` | seal 40 × 40, r 10 10 10 3, `#162637`, frame `#e6cb9944`, pressed in `0 2 4 rgba(5,12,22,.45)`; same glyph |
| Name | x 72, 16.5/20 w400 ls −0.17 | x 74, Georgia 17/21 |
| Context | 13/17.5, 3 below, one line with an ellipsis, secondary text | same |
| `···` | 34 × 38, 18, x 336, caption color | same |
| Rule between rows | from x 68 to the right edge, fades at both ends | full width |
| `+ New sphere` | row 44 tall under the last sphere, 14, accent color, 1 px rule above | same |

**Labels**

| Place | Text |
| --- | --- |
| Handle | F `Light & balance`, A `✦ Stars & reflection`; open: `Back to spheres` |
| Period | `14–20 Dec` for a week; `December` for a month (owner, 24 Dec) |
| Line above the list | `6 active spheres`, `Personal context` |
| Context of a row | the words of the owner; without them up to two active projects; with neither the line is absent and the name stands in the middle |
| Legend | `Distance · active days`, `Warm glow · your feeling` |
| Active days | `5 active days`, `1 active day`, `No days logged` |
| Period without a note | `+ Add a note`; without active days `No records yet this week.`, `No records yet this month.` (owner, 24 Dec) |
| Month of another year | with its year: `December 2025` (owner, 24 Dec) |
| Feeling, not rated | `How did it feel? ⌄` and `Optional · never carried forward`; unfolded `Optional · this week only` |
| Feeling, rated | `Felt 9/10 ⌃` and `Tap 9 again to clear` |
| Ends of the scale | `Rough`, `Great` |

**Stars summary**

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Lies on | the water of the landscape; padding 4 / 20 / 10 | chart paper, same padding |
| Map | x 20, y 102, 350 wide; as tall as the space left, at most 316 | same |
| Legend | 11.5/15.5, left caption color, right the color of feeling; the free space is shared evenly above and below it: y 449 with the scale, y 486 without | y 445, y 472 |
| Selected sphere | open text, padding 12 / 2 / 6; stands on the bottom of the summary: y 503 with the scale, y 578 without | in a frame 1 px `#e6cb9938`, r 12, padding 14 / 15 / 13, fill `rgba(24,41,58,.92)` to `rgba(16,30,44,.94)`; y 495, y 550 |
| Name, active days | 21/24 w500 `#ffffff`, 12.5 secondary text | Georgia 21/24 |
| Days of the week | seven columns: letter 11, below it a drop 6.5 with a glow when active | letter 11, bar 40 × 2.5 |
| Note of the period | 14/20, secondary text | Georgia italic 14.5/20 |
| Feeling | rule above; question 13/17.5 w500 in the color of feeling, hint 11.5 caption color on the right | same |
| Scale | eleven stops 27 × 27, digit 12.5; chosen: filled with the color of feeling, digit w600 `#152438`, glow 14; chosen 0: ring 1.5 with a glow 8, no fill | same |
| Ends of the scale | 10.5, caption color | same |

**The map.** Field 350 × 292, centre (175, 146).

- Every sphere keeps its own direction forever: six spheres stand every 60° from the top. The distance from the centre is the number of active days: r 24 for none, r 98 for every day of the period that has passed. It never means a share of time.
- Names stand on r 124, F 12 · A Georgia 12.5, secondary text. The selected one is w500, F `#ffffff` · A `#f2cd8c`.
- The first selected sphere is the one with the most active days.

| Part | Frosted Light: light veil | Celestial Atlas: star chart |
| --- | --- | --- |
| Shape through the stars | one smooth closed curve; fill from the centre `#e8f8ff` at 28 %, `#9ceee2` at 14 % at 56 %, `#b8d8f8` at 6 %; line 1.25 `rgba(244,251,255,.52)` with a glow 2.6 | straight lines 1.05 `rgba(242,205,140,.42)`, fill `.06` |
| Around it | a second veil 12 further out, `rgba(182,232,244,.12)`, blur 9; a circle r 104 `rgba(232,246,255,.03)` | rings r 34, 66 (dashed 2 / 4) and 98, `#e6cb99` at 13, 13 and 24 %; 36 ticks on the outer ring; one ray per sphere at 14 % |
| Star | white spark of four rays, 5.6; selected 7.4 | crisp star of four rays, 6.8 `#dbe9f8`; selected 8.2; rated `#ffe4b0` |
| Feeling | warm glow, r 20 to 38 and strength 48 to 98 % as the rating grows: `#ffe4c4` at 86 %, `#ffc28e` at 34 % at 48 %, gone | r 16 to 32, strength 42 to 95 %: `#f5cf8b` at 76 %, `#e8b86a` at 26 % at 52 %, gone |
| Rated 0 | ring r 10.5, 1.5 px `#ffd4ab` on `rgba(42,64,94,.55)` | ring r 10.5, 1.5 px `#f2cd8c` on `#101b2b` |
| Not rated | cool glow r 15 at 75 % | no glow |
| Selected | ring r 16, 1.15 px `rgba(255,255,255,.82)` | ring r 15.5, 1.1 px `#faf0e0` at 85 % |

**States**

| State | Look |
| --- | --- |
| Quiet week | every star on r 24, the hairline is one line, the detail reads `No days logged` and `No records yet this week.` |
| Sphere without a rating | the question is folded into one row; the map keeps the free space |
| Sphere rated 0 | a ring, clearly different from a sphere that is not rated |
| Month | letters give way to dates in the days of the selected sphere (the same marks in rows of seven; owner, 24 Dec) |
| Current period | `›` cannot be used |
| No spheres at all | [First run](#first-run) |

**Taps and gestures**

| Action | Result |
| --- | --- |
| Handle: pull or tap | the summary opens and closes |
| `‹`, `›` | the previous or next period; a tap on the range switches week and month |
| Row | the [sphere screen](#sphere-screen) |
| `···` | the [menu of the sphere](#menu-of-a-sphere) |
| `+ New sphere` | the [sphere form](#sphere-form) |
| Star or its name | selects the sphere |
| Question | unfolds the scale |
| Number | saves at once; the same number again clears the rating |

**Motion.** The panel follows [Motion](#motion).

| Movement | Value |
| --- | --- |
| Hairline | 260 ms |
| Stars | glide to a new place when the period changes, 320 ms, the easing of the panel (owner, 24 Dec) |
| Reduce Motion | the panel, hairline and stars change at once |

### Menu of a sphere

A floating card at the bottom, opened by `···` of a row in the list. The screen behind it is darkened. It is not the [small menu](#bottom-sheet-and-controls).

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Card | 366 × 246, x 12, 14 above the screen edge, over the bottom bar; r 20; padding 12 / 14 / 10 | same |
| Fill, frame | opaque `#324a6d`, 1 px `rgba(240,249,255,.30)` | opaque `#18293b`, 1 px `#f0d6a255` |
| Shadow | `0 18 42 rgba(0,0,0,.48)` | same |
| Backdrop | `rgba(6,14,26,.54)` | same |
| Head | 41 tall: name of the sphere 16/21.6 w500, `✕` 28 × 28 at x 331; rule 1 px `rgba(230,242,255,.14)`, 4 below it to the first row | name Georgia 16 w400 |
| Row | 42 tall, gap 2, text 15, padding 6, no icons | same |
| `Remove sphere` | attention color of the theme (owner, 24 Dec; drawn as `#f4a498` in both) | same |

| Row | Result |
| --- | --- |
| `Edit sphere` | the [sphere form](#sphere-form) |
| `Move up`, `Move down` | the row changes its place at once and the card closes; the first sphere cannot move up, the last one cannot move down |
| `Remove sphere` | the sphere leaves the list at once, without a question; its tasks, projects and habits stay without it (owner, 24 Dec) |

- Toast after a removal: `Home removed (tasks & projects kept)` with `Undo`; then `Restored`. `Undo` returns the sphere to its place and to everything it was linked to.
- On the [sphere screen](#sphere-screen) the same card has two rows, `Edit sphere` and `Remove sphere` (owner, 24 Dec). After a removal the list opens.
- Closes with a row, `✕`, a tap on the backdrop or a pull down. **Motion.** As the bottom sheet, see [Motion](#motion).

### Sphere screen

One sphere: what belongs to it, how it should feel, its projects, habits and activity. Contents and labels come from the layout. No theme mockup draws this screen, so its look is taken from the [project screen](#project-screen) and the list of [Spheres](#spheres) (owner, 24 Dec).

**Structure, top to bottom:** Back and `···` · icon, name, personal context · vision · tabs · the content of the tab · bottom bar with `Spheres` active. There are no arrows to the neighboring spheres; the tabs start on `Projects`.

**Head**

| Element | Geometry |
| --- | --- |
| Header | as on the [project screen](#project-screen): 62 tall, `‹ Spheres` 14 at x 14, `···` in a 44 × 44 area at x 332; no star |
| Panel padding | 18 / 20 / 40 |
| Icon | 46 × 46, glyph 24; F the circle with a halo, A the seal of the list with r 11.5 and 3 at the lower left corner |
| Name | x 80, y 80; 27/30, F Manrope w300 ls −0.4 · A Georgia w400; two lines, then an ellipsis (owner, 24 Dec) |
| Context | 13/17.5, 4 below the name, secondary text; the same words as in the list. Without it the name stands in the middle of the icon |
| Vision | 14 below; F Manrope 16/23, A Georgia italic 17/23; main text, two lines, then an ellipsis |
| Tabs | 16 below, full width; the control of the project screen: `Projects`, `Habits`, `Activity` |

**Projects**

| Element | Geometry |
| --- | --- |
| Line of the years | 44 tall, 8 below the tabs; `In focus` as a section label on the left, on the right the years in the form of [Projects](#projects): F words 15, gap 16, chosen with a line, A control 32 tall |
| Projects in focus | the gallery and cards of [Projects](#projects), 328 wide, gap 10; sideways one card at a time |
| Other projects | label with their number 12 on the right, 18 above, 6 below; row 61 tall under a rule: tile 40, name 15/19, second line 12.5/17, star 18 in a 44 × 44 area |
| `+ New project` | row 44 tall under a rule, 14, accent color |

- The years are those that have projects of this sphere, and always this year; next year appears with its first project (owner, 24 Dec). The year changes the projects only.
- Second line of a row as on the card in [Projects](#projects); in a coming year `Continued from 2026` or `New for 2027`; a frozen or ended project shows its status, `Frozen · 2 Nov`, `Completed · 3 Oct`, stands after the active ones at 72 % and has no star (owner, 24 Dec).
- Star: in or out of focus of this year, with `Undo`; the project moves between the two groups.

**Habits**

| Element | Geometry |
| --- | --- |
| Line of the week | 44 tall: `This week` as a section label, `14–20 Dec` 12 in caption color on the right |
| Row | 50 tall, 1 px rule between rows; mark in a column 24 wide, gap 12, name 15/20 in one line, value 13, seven dots 7 with a gap 5 |
| Mark | yes/no: the check 21 of Today; count and time: the icon 22 in the habit color, with the value `4/10` or `4/10 min` before the dots |
| `+ New habit` | row 44 tall under a rule, 14, accent color |

Only active habits, in the order of [All habits](#all-habits). The week is always the current one.

**Activity.** See [Activity of a sphere](#activity-of-a-sphere).

**States**

| State | Look |
| --- | --- |
| No vision | `+ Add vision` 15/23, caption color |
| No projects at all | no line of the years; 48 below it `No projects yet` 16/21, `Start one here, or choose this sphere in the settings of a project.` 14/20, secondary button `+ New project` 44 tall, 18 below (owner, 24 Dec) |
| Nothing in focus this year | `Choose a project from this year to keep it here.` 14/20 under the line of the years; the label below reads `All projects` |
| No projects in the chosen year | `No projects in 2025.` 14/20 (owner, 24 Dec) |
| No habits | the same form: `No habits yet`, `Habits of this sphere appear here with their week.`, `+ New habit` (owner, 24 Dec) |

**Taps**

| Tap | Result |
| --- | --- |
| Back | the list of spheres, at the same place |
| Vision, `+ Add vision` | the [sphere form](#sphere-form) with the cursor in `Vision` |
| Card, row of a project | the [project screen](#project-screen); Back returns here |
| Mark of a habit | today: a yes/no habit changes at once, another one opens the day sheet of the [habit page](#habit-page) |
| Name of a habit | the habit page |
| `+ New project` | the sheet [New project](#new-project) with this sphere and the chosen year |
| `+ New habit` | the [habit form](#habit-form) with this sphere |
| `···` | the [menu of the sphere](#menu-of-a-sphere) |

Each tab keeps its scroll position. **Motion.** Opens like every secondary screen; the thumb of the tabs follows [Motion](#motion), the content changes at once. Materials: column of secondary screens in [Materials](#materials).

### Activity of a sphere

The third tab of the [sphere screen](#sphere-screen): on how many days the sphere was alive. No mockup was drawn for it: the look, the meaning of a circle and the tap on a day are accepted by the owner (24 Dec); what the pictures did not show is marked.

A day is active when a task of the sphere was completed, a habit of the sphere was marked, or at least 15 minutes were logged in it. This is the count of [Spheres](#spheres). The circle does not show how much was done. The feeling from 0 to 10 stays in the Stars summary and is not repeated here.

**Geometry**

| Element | Geometry |
| --- | --- |
| Line of the period | 44 tall, 8 below the tabs; on the left `Week`, `Month`, `Year` in the form of the years; on the right two arrows 44 × 44 at x 294 and x 338, chevron 20 |
| Name of the period | 13/17.5 w600, accent color, 2 below |
| Number | 2 below it, 36 tall: F Manrope 32 w300, A Baskerville 33; then `of 6 days` 15 in secondary text |
| Week | 14 below: initials 11/15, circles 38 in seven equal columns, 8 between them; number of the day 13 |
| Month | the calendar of the [habit page](#habit-page): initials, circles 30, week pitch 46, number 12 |
| Year | twelve small months, four in a row, 77 wide, gap 14 across and 16 down; name 12/16 on the left, number of active days on the right; 5 below it seven columns of circles 8.9 with a gap 2.5, Monday first |
| `Habit check-ins` | section label, 18 above, 6 below; row 41 tall with a rule: name 15, `5 days` 13 in secondary text on the right |

**Look of a day**

| State | Week and month | Year |
| --- | --- | --- |
| Active | full circle in the color of the sphere, number w600 F `#223854` · A `#162235` | full circle |
| Not active | neutral circle of the habit page, F `rgba(232,246,255,.18)` · A `#24384c` | same |
| Today | ring 2 px, 2 outside: F `#f7fbff` · A `#f2cd8c` | ring 1 px, 1 outside |
| Future | 1 px line, F `rgba(232,246,255,.30)` · A `#e6cb9948`, number in caption color | line .75 px |

**Labels**

| Place | Text |
| --- | --- |
| Period | `14–20 December`, `December 2026`, `2026` |
| Number | `5 of 6 days`, `12 of 19 days`, `166 of 353 days` |
| Nothing in the period | `No days logged` 16 in place of the number |
| Under the map of a sphere that has no activity yet | `A day counts when you finish a task, mark a habit or log 15 minutes in this sphere.` 14/20, secondary text |
| Habits | `5 days`, `1 day`, `0 days`: on how many days of the period the habit was kept |

- The second number is the days that have passed. Today joins both numbers only when it is active, as on the habit page.
- The tab opens on the current week and remembers `Week`, `Month` or `Year` on this device (owner, 24 Dec).
- `›` cannot be used in the current period; `‹` stops at the period of the first active day (owner, 24 Dec).
- A tap on a past day or today opens that day on Today; in the year a tap on a month opens this month (the month: owner, 24 Dec). A future day does nothing.
- A sphere without habits has no `Habit check-ins`.
- **Motion.** The map of another period appears as another month on the habit page: 220 ms with a 12 px shift from the side of the arrow. `Week`, `Month` and `Year` change at once (owner, 24 Dec). With Reduce Motion everything changes at once.
- On phones up to 345 px wide the week circles are 34; the circles of the year become smaller with the width, 6.4 at 320.

### Sphere form

A sheet for a new sphere and for an existing one, opened by `+ New sphere`, by `Edit sphere` and by a tap on the vision.

**Structure, top to bottom:** handle · `Cancel`, title, `Save` · `Card preview` · icon and name · `Personal context` · `Vision (optional)` · `Remove sphere`.

| Element | Geometry |
| --- | --- |
| Header | as in the [task sheet](#task-sheet), without `···` |
| `Card preview` | card of the theme 66 tall, padding 14, with the icon, name and context of the list; it follows every change |
| Icon button | 52 × 52, 14 below the preview; F the circle with a halo, A the seal; glyph 27 |
| Name | field 288 × 52, text 16, 10 to the right of the icon |
| Icon and color | the card of the [habit form](#habit-form), 10 below the name: twelve icons, `All icons ›`, ten colors (owner, 24 Dec; the layout has six icons and eight colors). The ten pictograms of the spheres come first |
| `Personal context` | field 44 tall, up to 120 characters; hint 12/17 in caption color, 6 below |
| `Vision (optional)` | field at least 92 tall, 16/23 |
| `Remove sphere` | 44 tall under a rule, 14, attention color; only for an existing sphere |
| Label of a field | 13/17.5 w500, 14 above, 6 below |

| Place | Text |
| --- | --- |
| Title | `New sphere`, `Edit sphere` |
| Empty preview | `Untitled sphere`, `Shown with name alone` |
| Placeholders | `Sphere name`, `e.g. Repairs · Everyday routines`, `How you want this part of life to feel` |
| Hint, with a context | `Your personal line always wins — project changes never overwrite it.` |
| Hint, without it | `Empty — card automatically shows active projects (Kitchen shelves · Reading corner).`; a new sphere: `Optional. Leave empty to show active projects automatically when added.` |
| Toasts | `Sphere added`, `Sphere saved` |

- The card of icons is open for a new sphere and closed for an existing one; a tap on the icon opens and closes it.
- A new sphere gets the first color that no other sphere has. The name has up to 60 characters.
- `Save` cannot be used while the name is empty; `Cancel` drops the changes. A new sphere takes the last place in the list.
- `Remove sphere` works as in the [menu](#menu-of-a-sphere).
- The sheet grows with the icon card up to 30 from the top of the screen, then its content scrolls under the header.

### First run

The Spheres screen while there are no spheres: choosing the first ones. Nothing is chosen in advance.

**Structure, top to bottom:** title of [Spheres](#spheres), without period and hairline · panel at its usual place, y 98, without a handle: heading, explanation, areas, own area, a line about the choice · footer · bottom bar. The landscape and the chart behind it are those of Spheres (owner, 24 Dec).

| Element | Geometry |
| --- | --- |
| Heading | y 124, 25/30, F w300 · A Georgia |
| Explanation | 14/20, secondary text, 6 below |
| Area | chip 42 tall, 18 below, r F 14 · A 10, padding 12 / 14; icon 17 in the color of the sphere, gap 8, text 15; 8 between chips, they wrap |
| Chosen area | fill of a chosen segment, ring 1 px of the progress color, text `#ffffff` |
| Own area | 16 below: field 44 tall, text 16, and a secondary button `Add` 64 × 44, gap 8 |
| Line about the choice | 13/19, secondary text, 12 below |
| Footer | 78 tall above the bottom bar under a rule; `Skip for now` 14 on the left, primary button 44 tall on the right |

| Place | Text |
| --- | --- |
| Heading | `Where to start` |
| Explanation | `Pick only the areas that fit your life right now, or type your own. Nothing is preselected.` |
| Areas | `Health`, `Home`, `Family & friends`, `Partner`, `Career`, `Finance`, `Creativity & rest`, `Personal growth` |
| Own area | `Add your own (e.g. Pets, Garden)` |
| Line about the choice | `Tap any areas above or add your own.`; `1 sphere selected — you can add more or rename anytime.`, `3 spheres selected — …` |
| Button | `Choose at least one`, cannot be used; `Start with 3` |

- An own area joins the chips as chosen; the same name is not added twice.
- `Start with 3` creates the spheres in the order of the chips and the list appears.
- The areas use the pictograms of the spheres: pulse, house, two figures, two rings, briefcase, coins, spark, sprout.
- Content that does not fit scrolls between the edge of the panel and the footer.

**After `Skip for now`, or when the last sphere is removed:** in the middle of the panel the icon 72, `No spheres yet` 22/28, `You can start using Today and Inbox right away, and add spheres whenever you like.` 14/20 and a primary button `Choose spheres` 44 tall, which returns to the choice (owner, 24 Dec).

**Pictograms of the spheres.** Ten drawings on a field of 24, line 1.75 with round ends, no fill: Health, a pulse; Growth, a sprout; Home, a house; Work, a briefcase; Family, a tall and a small figure; Friends, two linked rings; Creativity, a spark of four rays; Rest, a crescent; Finance, coins; Travel, a paper plane. The list of Spheres is drawn with them in both themes. A sphere that has the usual icon of the same meaning gets the new drawing (owner, 24 Dec).

### Project screen

One project: what it is for, where it stands, what comes next. Contents, order and labels come from the layout, the look from the theme mockup, which draws the cover, the tabs, the cards and the controls.

**Structure, top to bottom:** Back, focus star and `···` · cover with the title · path of the stages · tabs with one action beside them · the content of the tab · bottom bar with `Projects` active.

The `Project` tab holds, in this order: vision, pinned note, next step, tasks, habits, two buttons. An ended or frozen project shows a card with its status above the vision, see [Project status](#project-status). The other two tabs are [Project history](#project-history) and [Project links](#project-links).

**Head**

| Element | Geometry |
| --- | --- |
| Header | 62 tall, the panel starts at y 62; `‹ Projects` 14 at x 14; star 18 and `···` in 44 × 44 areas at x 288 and x 332 |
| Panel padding | 16 / 20 / 40 |
| Cover | the photo, 351 × 132 at y 78, r F 18 · A 10, the lower 70 % darkened; inset 14, title 24/26 on the left, `12 d left · 31 Dec` 12 on the right, attention color (owner, 24 Dec) |
| Without a photo | a [plate](#plate-of-a-project-without-a-photo) of the same size with the icon, same title and date (owner, 24 Dec) |
| Title | F Manrope w300 · A Georgia w400; white; one line, then an ellipsis (owner, 24 Dec) |

**Path of the stages**

| Element | Geometry |
| --- | --- |
| Place | 14 below the head; equal columns over the full width |
| Mark | circle 22; reached: filled with the progress color, dark tick 12; current: ring 1 px of the progress color with a point 9; ahead: line 1 px `rgba(220,236,252,.28)` |
| Line between marks | 1 px, 4 free on both sides; after a reached stage the progress color at 60 % |
| Names | 12/16, 5 below the mark; the current one w500 in main text, others in secondary text |
| More than five stages, or names that do not fit | marks only; under them the name of the current or the tapped stage and its place, `Sleeves · 3 of 8` |
| No stages | the path is absent, the button reads `+ Add stages` |

**Tabs**

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Control | 12 below the path, 38 tall, padding 3, r 14, thumb r 12; text 13, chosen w500 `#ffffff` | 40 tall, r 10, thumb r 8 |
| Labels | `Project`, `History`, `Links 2`; without links `Links` | same |
| Action beside it | 12 to the right, 14, accent color, 44 tall touch area: `+ Note`, on `Links` `+ Link` | same |

**Content of the Project tab**

| Element | Geometry |
| --- | --- |
| Section label | 11/16 w500 ls 1.6 caps, accent color; 16 above, 6 below |
| Card | r F 18 · A 10; padding 12 × 14; list cards 0 × 14 |
| Vision | plain text 15/21.5, no card |
| Pinned note | 14/20; photo below it 110 tall, 10 between; `Edit` on the left and `Open in history ›` on the right, 13, accent color, 10 above |
| Next step, task | 44 tall, checkbox 21 with a line 1.4, gap 11, text 15; 1 px rule between tasks |
| Habit | the same row with the check of the habit on the left and its seven days on the right |
| Buttons | 14 below the last card, two of 44 tall, gap 10, 14.5 w500: `Edit stages` secondary, `+ Add task` primary |

**States**

| State | Look |
| --- | --- |
| No vision | `+ Add vision` 15 in caption color |
| No next step | card with `Choose the next step` in caption color |
| No pinned note, no tasks, no habits | the section is absent |
| No deadline | nothing on the right of the title |
| Overdue | `Was due 3 Dec` in secondary text |
| In focus | star filled with the accent color; otherwise outline |
| Task done | as on [Today](#today); it moves to `History` (owner, 24 Dec) |
| Ended or frozen project | card 44 tall: status icon 17, status with its date 14, on the right `Restore` or `Resume` 13 in the progress color; see [Project status](#project-status) |

**Taps**

| Tap | Result |
| --- | --- |
| Back | the previous screen, at the same place |
| Star | in or out of focus, with `Undo` |
| `···` | [Project settings](#project-settings), [Project status](#project-status), `Add to focus` or `Remove from focus`, `Remove from 2026` for a project that has other years too (label: owner, 24 Dec) |
| Cover | opens the photo; a plate opens the project settings (owner, 24 Dec) |
| Stage | a reached one: its day in [Project history](#project-history); another one: its name and state under the path. With marks only the first tap shows the name, a second one opens the day (owner, 24 Dec) |
| Tab | switches in place, each tab keeps its scroll position |
| Vision, `+ Add vision` | edits the text in place |
| `Edit`, `Open in history ›` | the [project note](#project-note); the note in `History` |
| `Edit stages`, `+ Add stages` | the sheet [Stages](#stages) |
| Row | the task sheet or the habit page |

**Motion.** Opens like every secondary screen. The thumb of the tabs follows [Motion](#motion); the content changes at once. Materials: column of secondary screens in [Materials](#materials).

### Project history

The second tab of the [project screen](#project-screen): notes, stages and finished work of the project by day, newest first. The history keeps everything; the `Project` tab shows only one pinned note.

**Structure, top to bottom:** line `Latest ↑` and `Notes only` · days. A day holds its date, then the note with its photos and actions, the stage finished that day, and one line about the work.

**Reading.** The tab starts as the rest of the project screen, with the head and the path above it. While the list scrolls, the head and the path leave with it; the tabs and the line stay under the header of the screen, and the title of the project appears in that header. Scrolling back to the top returns the head (owner, 24 Dec; joins the two layouts).

| Element | Geometry |
| --- | --- |
| Line above the list | 44 tall, directly under the tabs; text 14, accent color; the active `Show all` w500 `#ffffff` |
| Title in the header | 15 w500, in the middle between Back and the star, one line with an ellipsis |
| Tabs and line that stay | tabs y 72, line y 110; the text starts at y 154 |
| Day | 18 above and below, 6 above the first; 1 px rule between days |
| Date | 19/24, accent color, type of a sheet title; 8 below it |
| Note | 16/23, main text |
| One photo | whole, in its own proportions, in the middle; at most the width of the text and 32 % of the screen tall; r F 14 · A 10; 12 above |
| Several photos | two columns of squares 171.5, gap 8, same radius |
| Actions | row 44 tall under the note, 13, accent color: `Edit` on the left, `Pin to project` or `Unpin` on the right |
| Finished stage | rhomb 7 and text 15/22 in the progress color, 10 above |
| Line of work | 40 tall; arrow 12, text 14 in secondary text |
| Task in the open line | 30 tall, 20 from the left, 14/20; its time on the right in secondary text |

**Labels**

| Place | Text |
| --- | --- |
| Line | `Latest ↑`; `Notes only`, when it is on `Show all` |
| Date | `19 Dec 2026`, always with the year |
| Finished stage | `Body finished` |
| Line of work | `2 done · 15 min logged`; without finished tasks `35 min logged`; without time `2 done` |
| Empty | `Nothing here yet` 16/21; `Notes, finished tasks and stages of this project are kept here by day.` 14/20; button `+ Note` (owner, 24 Dec) |

**Taps**

| Action | Result |
| --- | --- |
| `Latest ↑` | the list returns to the newest day |
| `Notes only` | only days with a note, without stages and work; each of the two views keeps its own place |
| `Edit` | the [project note](#project-note) |
| `Pin to project` | the note takes the place of the pinned one; there is only one. Toast `Pinned to project` with `Undo` (owner, 24 Dec) |
| Photo | opens over the whole screen |
| Line of work | opens and closes in place; closed at first |
| A reached stage in the path | this tab at the day of the stage, with `Notes only` switched off |
| Task in the open line of work | the task sheet (owner, 24 Dec) |

- A total of the whole project is not shown here; the time stands with its days (owner, 24 Dec).
- Habits do not appear in the history.

**Motion.** The head leaves with the scroll, without its own animation; the title in the header fades in over 140 ms (owner, 24 Dec). The line of work opens in 180 ms (owner, 24 Dec). With Reduce Motion both happen at once.

### Project links

The third tab of the [project screen](#project-screen): web addresses that belong to the project.

| Element | Geometry |
| --- | --- |
| Row | 67 tall, 1 px rule between rows; link icon 17 in secondary text, gap 12 |
| Name, website | 16/21.5; 13/19 in secondary text, 2 below |
| `Edit` | 14, secondary text, touch area 44 × 42 at the right edge |
| Action beside the tabs | `+ Link` |

| Place | Text |
| --- | --- |
| Tab | `Links 3`; without links `Links` |
| Website | `example.com ↗`, only the host |
| Sheet | title `Link`, a new one `New link` (owner, 24 Dec); fields `Web address` and `Name`; placeholder `Optional — defaults to website`; `Remove link` in the attention color |
| Error | `Enter an http:// or https:// address.` |
| Toasts | `Link added`, `Link updated`, `Link removed` with `Undo` |
| Empty | `No links yet` 16/21; `Save a pattern, video or reference for this project.` 14/20; button `+ Link` |

- A tap on a row opens the website; `Edit` opens the sheet. The sheet has `Cancel` and `Save`, as every form.
- The address is needed, the name is not: without it the host is used.
- The empty text stands in the middle, 72 below the tabs, with its button 44 tall 18 below.

### Project note

A sheet for one note of a project, opened by `+ Note` and by `Edit`. Different from a [note of a day](#note-editor): it has a date without a time, photos, and it can be pinned.

**Structure, top to bottom:** handle · `Cancel`, date, `Save` · text · photos · `+ Photo` and `Pin to project` in one row · `Delete note` for a saved note.

| Element | Geometry |
| --- | --- |
| Header | as in the [task sheet](#task-sheet); the date 15 with an arrow 14 in the middle, 44 tall |
| Text | field 350 wide, at least 136 tall, 16/23, padding 10 × 13; grows by lines |
| Photos | 64 × 64, r 10, gap 8, 10 below the field; a round `×` 22 on the upper right corner |
| Tools | row 44 tall, 10 below: `+ Photo` a secondary button, `Pin to project` 14 with a mark 22 at the right edge |
| Hint | 13/19, caption color, under the tools |
| `Delete note` | 14, attention color, row 44 tall under a rule |

| Place | Text |
| --- | --- |
| Date | `19 Dec 2026`; a new note takes today |
| Placeholder | `What happened? Paste a link here, too.` |
| Hint | `Replaces the pinned note from 2 Dec 2026. It stays in History.`; only when another note is pinned |
| Toasts | `Saved to History`, `Saved and pinned`, `Note deleted` with `Undo` (the last one: owner, 24 Dec) |

- `Save` cannot be used while the text is empty. `Cancel` drops the changes.
- A tap on the date opens the calendar in place, as in the task sheet (owner, 24 Dec).
- A note holds up to six photos. A tap on a small photo opens it over the whole screen; `×` takes it out of the note.
- A web address in the text can be tapped in the history and in the pinned note.

### Stages

Sheets for the stages of a project, opened by `Edit stages` and `+ Add stages`. A stage is a checkpoint with a name; tasks are not tied to it. This is the only place where stages are edited.

**List**

| Element | Geometry |
| --- | --- |
| Title | 22, the count `3 of 8` 14 beside it in secondary text; close button 32 |
| Row | 64 tall, 1 px rule; mark 22, gap 12; name 16/22.5; state 13/18, 2 below; chevron at the right edge |
| Mark | finished: filled with the progress color, dark tick 12; current: ring with a point 9; open: ring 1 px |
| `+ New stage` | row 48 tall under a rule, 15, accent color |

**One stage**

| Element | Geometry |
| --- | --- |
| Header | `Cancel`, title, `Save`, as in the [task sheet](#task-sheet) |
| `Name` | field 44 tall |
| Actions | two secondary buttons 44 tall, gap 10, 10 below the field; a finished stage has its date 14 on the left and one button |
| Place | row 44 tall: text 14, on the right two buttons 44 × 44, gap 6, arrows 18; the one that cannot be used at 34 % |
| `Delete stage` | 14, attention color, row 44 tall |

**Labels**

| Place | Text |
| --- | --- |
| State | `Finished · 2 Dec 2026`, `Current`, `Open` |
| Title of one stage | `Stage 2`, a new one `New stage` |
| Actions | `Make current` or `Clear current`; `Mark finished`; for a finished stage `Reopen stage` |
| Place | `Position 2 of 8` |
| Question | `Delete stage?`, the name of the stage 15/21, buttons `Cancel` and `Delete stage` |

- A new stage stands last. The list grows with the number of stages and scrolls under its title; after a stage is closed it stays at the same place.
- `Mark finished` takes today; the date can be changed by a tap on it (owner, 24 Dec). Finishing the current stage does not choose the next one: until then the path has no current stage and the caption says `No current stage`.
- One stage is current or none. A finished stage that is made current is opened again (owner, 24 Dec).
- The arrows move the stage by one place in the list and in the path.
- The path of the project is not repeated in the sheet (owner, 24 Dec).

### Project status

A sheet opened by `···` → `Project status`. A tap on a status saves it and closes the sheet; there is no `Save`.

| Element | Geometry |
| --- | --- |
| Title | the name of the project, 22; close button 32 |
| Hint | 13/19, caption color, 6 above the list |
| Option | 67 tall, 1 px rule; icon 19, gap 12; name 15/22; description 13/19, 1 below; tick 17 in the progress color on the current one |

| Status | Icon | Description |
| --- | --- | --- |
| `In progress` | point in a ring, secondary text | `Active project on your 2026 list` |
| `Frozen` | snow star, secondary text | `Paused for now, easy to resume later` |
| `Completed` | tick in a ring, progress color | `Finished, stays in your 2026 record` |
| `Closed` | half-filled ring, accent color | `Ended unfinished, without calling it failed` |
| `Cancelled` | crossed ring, secondary text | `Dropped, history and notes stay in the archive` |

- Hint: `History, notes and tasks are always kept. Ending a project hides its deadline.`
- Toast with the name and the new status, `Balcony herb garden: Marked completed`, with `Undo`.
- The word for a project and its shelf is `Completed`, for a stage `finished`.

**Ended project.** The project screen of a completed, closed or cancelled project keeps its head, path and tabs. Above the vision stands a card 44 tall: status icon 17, `Completed · 3 Nov` 14, on the right `Restore` 13 in the progress color. The star, the next step, the tasks still open and the two buttons at the end are absent; vision, notes, links and history stay readable. Notes, photos and links can still be added (owner, 24 Dec). A frozen project has the same card with `Frozen · 28 Nov` and `Resume`, and everything else stays (owner, 24 Dec).

### New project

A sheet opened by `+ New project`. Only the name is needed; the rest can be added later.

**Structure, top to bottom:** handle · `Cancel`, title, `Create` · cover and name · `Vision` · `Spheres` · `+ Add stages` · `Year` and `Status` · `Deadline & links`.

| Element | Geometry |
| --- | --- |
| Header | as in the [task sheet](#task-sheet), without `···` |
| Cover | 72 × 72, r F 16 · A 10, icon 26 on a [plate](#plate-of-a-project-without-a-photo) or the photo |
| Name | field 264 × 44, 14 to the right of the cover; `Cover & icon` 14 under it, 34 tall, accent color |
| `Vision` | field at least 68 tall, 16/23 |
| `Spheres` | chips 34 tall, gap 8 |
| `+ Add stages` | row 48 tall under a rule, 15, accent color |
| `Year`, `Status` | two segmented controls side by side, 39 % and 61 % of the width, gap 10 |
| `Deadline & links` | row 48 tall under a rule: 15 w500; on the right the value 13 and an arrow 14 |
| Label of a field | 13/17.5 w500, 14 above, 6 below |

**Opened parts**

| Part | Content |
| --- | --- |
| Icon and cover | the card of the [habit form](#habit-form) under the name: twelve icons, `All icons ›`, then `Choose photo` 42 tall in place of the colors (owner, 24 Dec); with a photo `Replace photo` and `Remove` (owner, 24 Dec) |
| Stages | the path as on the project screen; numbered rows 44 tall with `×`; field `Add a stage` with a button `Add` 44 tall. The new project opens with its first stage as current |
| Deadline and links | field of the date with `×`; rows of links 44 tall with `×`; field `https://…` with `Add` |

| Place | Text |
| --- | --- |
| Placeholders | `Project name`, `Why this project matters (optional)`, `Add a stage`, `https://…` |
| Year | this year and the next one |
| Status | `In progress`, `Frozen` |
| Value of the closed row | `Optional`; filled `Due 30 Sep · 1 link` |
| Toast | `Project created` |

- `Create` cannot be used while the name is empty. `Cancel` drops everything.
- After `Create` the new project opens. The year is that of the board the sheet was opened from.
- The date opens the calendar in place, as in the task sheet (owner, 24 Dec).
- The sheet grows with the opened parts up to 30 from the top of the screen, then its content scrolls under the header.

### Project settings

A sheet opened by `···` → `Project settings`: the same fields for an existing project. Stages are edited in [Stages](#stages), links in [Project links](#project-links), the status with its explanations in [Project status](#project-status).

| Element | Geometry |
| --- | --- |
| Cover | 92 × 92, r F 16 · A 10 |
| Icon, name | button 44 × 44 with an icon 20 and field 192 × 44, gap 8, 14 to the right of the cover |
| Under the name | `Change cover` 14 in accent color, `Remove` in secondary text, 34 tall; without a photo `Choose photo` (owner, 24 Dec) |
| `Vision` | field at least 89 tall |
| `Spheres` | as in a new project |
| `Year`, `Status` | two fields 170 × 44 with an arrow, gap 10; each opens its list in place (owner, 24 Dec) |
| `Also in 2025` | 12/16, caption color, under the year; only for a project of several years |
| `Deadline` | row 55 tall under a rule, 16; value 14 and a chevron; without a date `None` (owner, 24 Dec); opens the calendar in place, with `Remove deadline` 14 in secondary text under it while there is a date (owner, 25 Dec) |
| `Delete project` | 14, attention color, row 44 tall under a rule |

- Title `Project`; `Cancel` and `Save` as in every form. `Save` cannot be used while the name is empty.
- A new year moves the project from its last board only; earlier boards keep it.
- `Delete project` asks first, with the name of the project: `Delete project?`, `It leaves the list with its notes, links and stages. Its tasks stay, without a project.` (owner, 24 Dec), buttons `Cancel` and `Delete project`.

### Boards of the years

How the list of [Projects](#projects) changes from year to year. A new year starts empty, nothing moves into it by itself, and a project that continues keeps one history in all its years.

| Element | Geometry |
| --- | --- |
| Empty year | 26 below the start of the list: title 23/27.5 w300, 10, text 14/21, 18, then two buttons 44 tall, gap 8 |
| Row of a planned project | 61 tall; tile 40; name 15; caption 12.5/17 with `Continued from 2026` in the progress color; star 18 and `×` 15 in touch areas 44 tall at the right edge |
| Line of actions | 44 tall under a rule, 14, accent color, gap 18; the two actions go on two lines when they do not fit |

| Place | Text |
| --- | --- |
| Empty year | `2027 is open`; `Choose projects to continue from earlier years, or start a new one. Nothing from 2026 moves by itself.`; buttons `Continue from earlier years`, `+ New project for 2027` |
| Caption | `Continued from 2026 · Creativity`; `Home · New for 2027` (owner, 24 Dec) |
| Line of actions | `+ Continue from earlier years`, `+ New project` |
| Toasts | `Added 2 projects to 2027`; `Removed from 2027 (2026 untouched)`; both with `Undo` |

- The star puts a project in focus of that year; continuing never does it. A project in focus is a card in `In focus`, as this year.
- `×` takes the project off this year only and stands on boards ahead. Only a continued project has it: one that is new for that year has no other year to stay in and is removed with `Delete project` in its settings (owner, 25 Dec). On the board of this year the same action is in `···` of the project (owner, 24 Dec).
- `+ New project` stands under the active projects of this year and of the years ahead; `+ Continue from earlier years` beside it while there is a project to continue (for this year: owner, 24 Dec). A past year has neither.

**Sheet `Continue into 2027`**

| Element | Geometry |
| --- | --- |
| Title | 22; close button 32 |
| Explanation | 13/19, caption color |
| Heading of a group | 11/16 caps, 12 above |
| Project | 65 tall, 1 px rule; mark 22, gap 11; name 15/19.5; caption 13/16.5, 2 below |
| Button | 350 × 46, 24 from the bottom edge, stays while the list scrolls; the list fades 18 above it |

| Place | Text |
| --- | --- |
| Explanation | `Nothing is chosen for you. Pick projects for 2027, then set the focus on the 2027 board.` |
| Groups | `2026 focus`, `Other 2026 projects`, `Earlier years · 2025`; an empty group is absent |
| Caption | `Creativity · Sleeves · 2 of 4`, `Health · In progress`, `Creativity · Frozen` |
| Button | `Select projects to continue` cannot be used; then `Continue 2 projects into 2027` |

- Offered are projects in progress and frozen ones, never ended ones. A project that is already on the board stays in the list with `Already in 2027` and cannot be chosen.

### Shelves of a year

The rows of `Frozen`, `Completed` and `Archive` on [Projects](#projects); sizes are given there.

| Shelf | Caption of a row | Action |
| --- | --- | --- |
| `Frozen` | `Home · Paused 28 Nov` | `Resume` |
| `Completed` | `Home · Finished 3 Nov · 3 h 10 min` | `Restore` |
| `Archive` | `Creativity · Closed 19 Sep`, `Home · Cancelled 2 Aug` | `Restore` |

- The name of the `Completed` shelf is in main text, the other two in secondary text. The count stands at the right edge.
- `Resume` and `Restore` make the project active again; toast with `Undo`. A tap on the row opens the project.
- A shelf keeps the newest at the top (owner, 24 Dec). The time is the total of the project and is absent when nothing was logged.

### Bottom sheet and controls

Common parts of every screen. Fills are in [Colors](#colors), edges and shadows in [Materials](#edges-and-shadows-of-parts), press and movement in [Motion](#motion).

**Bottom sheet**

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Place | full width, bottom at the screen edge, above the bottom bar; as tall as its content; at the top at least the header of the screen stays visible (owner, 24 Dec) | same |
| Radius | 26 | 16 |
| Drag zone | 26 tall, handle 42 × 4, 11 from the top | same |
| Body padding | 2 / 20 / 24 | same |
| Title | 22 w300 | Georgia 22 |
| Close button | 32 × 32 | same |

Closes with the close button, a tap on the backdrop, a pull down or a flick. Unsaved text is kept until the sheet is opened again (owner, 24 Dec).

**Controls**

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Field | label 12, 6 below it the input: 44 tall, r 14, padding 10 × 13, text 16 | input r 10 |
| Between fields | 14 | same |
| Segmented control | 38 tall, padding 3, r 14, thumb r 12; text 13, padding 7 × 6, chosen w500 `#ffffff` | 40 tall, r 10, thumb r 8 |
| Chip | 31.5 tall pill, padding 7 × 12, text 13, dot 7, gap 6; between chips 8 | 33.5 tall |
| Stepper | 40 tall pill, padding 4 × 6, gap 10; buttons 30 × 30, sign 17; value 14 w500, at least 34 wide | same, 1 px frame |
| Primary, secondary button | 44 tall, r 14, 14.5 w500; two in a row share the width, gap 10 | r 10 |
| Toast | side margins 20, 12 above the bottom bar, padding 11 × 14, r 18, text 13.5; action w600 | r 10 |
| Switch | 46 × 26, knob 20, 3 from the edge | same |
| Settings row | 60 tall, title 14.5 w500, caption 12, 1 px rule between rows | same |

**Small menu.** Opened by `···`; inside a sheet the sheet under it is darkened by `rgba(5,14,25,.50)`, on a page nothing is darkened.

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Size | 254 wide, r 17 | r 10 |
| Row | at least 49 tall, padding 19; icon 19, gap 12, text 15; a second line 12/16 in caption color | same |
| Fill | `rgba(56,80,114,.97)`, top line `rgba(246,252,255,.16)` | `#1e3042`, frame `#f0d6a266` |
| Shadow | `0 14 34 rgba(4,12,24,.50)` | `0 14 34 rgba(4,12,24,.60)` |
| `Delete` | last, under a 1 px rule, icon and text in the attention color | same |
| Movement | 180 ms, from 96 % of its size at the button; fades in 140 ms (owner, 24 Dec) | same |

Closes with a choice or a tap outside.

**States**

| State | Look |
| --- | --- |
| Pressed | smaller for a moment, see [Motion](#motion) |
| Keyboard focus | line 1.5 px of the accent color, 2 outside |
| Placeholder | caption color |
| Cannot be used | 34 % (owner, 24 Dec) |
| Error under a field | text 12 in the attention color, 6 below the input; the frame of the input takes the same color (owner, 24 Dec) |
| Checkbox | ring; done: filled with the progress color and marked |
| Chip chosen | fill of a chosen segment, ring 1 px of the progress color, text `#ffffff` |
| Toast with an action | stays 3.2 s; `Undo` returns the change and closes it |

### Task sheet

Opened by a tap on the title of a task anywhere, by `Edit` in Inbox, and by `+ Add task` on a project. The common [bottom sheet](#bottom-sheet-and-controls) with its own header. Everything is edited in place; there is no separate reading view.

**Structure, top to bottom:** handle · `Cancel`, title, `···`, `Save` · task title and note · time spent · date and repeat rule · part of day · spheres · project. A 1 px rule separates the groups. When the sheet is taller than the screen, the header stays and the rest scrolls under it.

**Geometry.** Counted from the top of the sheet. The sheet grows upwards with its content, at most to 30 below the top of the screen.

| Element | Geometry |
| --- | --- |
| Header | 52 tall under the 26 px handle zone; `Cancel` 15 at x 20, 44 tall; title 19 centred; `···` 44 × 44 at x 251; `Save` 71 × 40, right edge at x 370, r as a primary button, text 15 w600 |
| Switch of the kind | the title of an existing task, habit, note or idea, with an icon of two arrows 16 (owner, 25 Dec), 8 after the text; 44 tall |
| Task title | y 78, 21/26.5 w500, padding 17 above and 4 below; grows by lines |
| Note | 16/22.7, padding 6 above and 14 below; grows by lines |
| Time spent | row 54 tall: label 14, value 16 w500, chevron, then the timer button 40 tall with icon 15 and text 14 |
| Time spent, open | two fields under the row, 170 × 44, gap 10; number 17, unit 14 on the right; 12 below them |
| Timer running | value in the progress color, pause 44 × 44, `Stop` 81 × 40; line 13/17.5 below, the block is 81 tall |
| Group | heading 13/17.5 w500 in a line 22 tall, 6 above its control; 9 above the heading, 12 below the control: 89 tall |
| Date | segmented control 350 × 40, three equal parts (owner, 24 Dec) |
| Part of day | segmented control 350 × 40, five equal parts; the last one is the time: a clock icon 16, or the chosen time (owner, 25 Dec) |
| Repeat rule | row 40 tall under the date: icon 16, text 14, chevron at the right edge |
| Spheres, project | chips 34 tall, gap 8, wrapping (owner, 24 Dec); `All 7 ›` 13 w500 on the right of the heading |
| Calendar | opens under the date, 250 tall: month 15 w500 and two arrows 44 × 44; weekdays 12; day circle 32, week pitch 36, number 14 |

**Labels**

| Place | Text |
| --- | --- |
| Header | `Task` with the icon of the switch; a new one `New task` |
| Empty title, empty note | `What needs doing?`, `Add a note` |
| Time | `Time spent`, `18m`, `Start`; open: `Hours`, `Minutes` |
| Timer running | `Running`, `00:42`, `Stop`; below `18m before this session · Stop saves the timer` |
| Date heading | the date itself: `Today · 19 Dec`, `Tomorrow · 20 Dec`, `Fri · 25 Dec`, with the year when it is another one; `No date` |
| Date | `Today`, `Tomorrow`, `Date` with a calendar icon 15 |
| Repeat | `Every Saturday`; shown only when the task repeats |
| Part of day | `Morning`, `Day`, `Evening`, `Any time`, then the clock icon or `14:30`; with a time the heading is `Day · 14:30` (owner, 25 Dec) |
| Spheres | `Spheres`, `All 7 ›`, `Less ⌃` |
| Project | `Project`, `Project · None`, `Project · Next step`; `All 15 ›`, `Less ⌃` |

**Behavior**

- `Save` applies everything and closes, `Cancel` drops the changes. `Save` cannot be used while the title is empty. A pull down or a tap on the backdrop closes the sheet and keeps the changes as a draft until it is opened again (owner, 24 Dec).
- Time spent is closed on opening. A tap on it opens the two fields with the total of the day. There are no `±15` buttons.
- `Stop` records the running time at once, and `Cancel` does not take it back. The fields are edited only while the timer does not run.
- `Date` opens the calendar in place; the week begins on Monday. A chosen day closes the calendar, stays marked on `Date` and is written in the heading. When there is no date nothing is marked.
- **Time** (owner, 25 Dec). A tap on the last segment opens the time picker of the phone. The time chooses the part of the day; a tap on any other segment, or `Reset` in the picker, clears the time. A task without a date gets today; when the date is removed, the time goes too.
- **Spheres.** Several can be chosen. Collapsed, the row shows the chosen ones and then suggestions, up to three in all; more chosen ones are all shown. `All` opens the full list in place.
- **Project.** One can be chosen; another tap on it clears it. Up to three suggestions, the chosen one first.
- **Mutual filter.** Chosen spheres narrow the suggested projects to those of any of them, more matches first; a chosen project narrows the suggested spheres to its own. Unrelated suggestions never fill empty places. A chosen project adds its spheres; a cleared project leaves them.
- **New task** (owner, 24 Dec). The same sheet with an empty title and the keyboard open, without `···` and `Time spent`. From a project the project and its spheres are already chosen and there is no date.
- With the keyboard open the sheet stands on it and the edited line stays visible (owner, 24 Dec).

**Task, habit, note or idea** (owner, 25 and 26 Dec). The title of the sheet of an existing task, habit, day note or idea is a switch; a new entry has a plain title. A tap opens the [small menu](#bottom-sheet-and-controls) under the title with `Task`, `Habit`, `Note`, `Idea`, the present kind marked. Another kind opens its own form in the same sheet, filled in with what both kinds have; the first kind chosen again brings its form back with its changes.

| Place | Text |
| --- | --- |
| Toast after `Save` | `Task turned into a habit`, `Note turned into an idea`, in the same way for the other kinds, with `Undo`, then `Restored` |
| A habit out of a longer text | notice above the name: `The rest of the text will not be kept`, `A habit has only a name.` |
| While the timer runs | the other kinds cannot be used and say `Stop the timer first` |

- Nothing changes before `Save`; `Cancel` leaves the entry as it was. What passes on and what stays in the past: `docs/design-spec.md` 3.2.

**`···` menu.** The [small menu](#bottom-sheet-and-controls), right edge at x 370, 2 below the header buttons.

| Item | Result |
| --- | --- |
| `Make next step` | only for a task of a project; the heading becomes `Project · Next step`. On the next step it reads `Remove from next step` |
| `Repeat` | the repeat settings. Without a date it cannot be used and says `Choose a date first` |
| `Move to Inbox`, `Keep project and spheres` | clears the date; `Save` applies it. Absent when there is no date. A task of a project is not listed in Inbox (owner, 17 Dec), so there the item reads `Remove date`, `Stays in the project` (owner, 24 Dec) |
| `Delete` | the menu turns into the question `Delete “Compare the two cuffs”?` with `Cancel` and `Delete task`; then the sheet closes and a toast says `Task deleted`. While the timer runs it cannot be used and says `Stop the timer first` |

**Repeat settings.** Replace the content of the sheet: header `Cancel`, `Repeat`, `Apply`.

| Element | Geometry and text |
| --- | --- |
| Presets | rows 49 tall, 16: `No repeat`, `Every day`, `Every Saturday`, `Every month · day 19`, `Every year · 19 Dec`, `Custom ›`; they follow the date of the task. The chosen one is in the accent color with a check |
| Custom, interval | `‹ Presets` 44 tall; `Every`, number field 75 × 44, unit field: `days`, `weeks`, `months`, `years` |
| `Repeat on` | weeks only: seven buttons 47 × 40, gap 4, `Mo` to `Su`; at least one stays chosen. Months: `Day of month` with a number field |
| `Ends` | segmented `Never`, `On date`, `After`; below it `Until` with a date field, or `After`, number field, `occurrences` |
| `Upcoming dates` | at the bottom, above a rule: the next three dates in the accent color, 15. Otherwise one line: `One-time task`, `Check the interval and end date.`, `No dates before the end.`; with the last two `Apply` cannot be used |

`Apply` returns to the sheet, where `Save` keeps the rule; `Cancel` returns without a change.

**A repeating task: one day or the series.** On `Save` with changed fields, and on `Move to Inbox`, the content of the sheet is replaced by a choice.

| Element | Geometry and text |
| --- | --- |
| Title | `Save changes` or `Move to Inbox`, as a sheet title |
| What changes | 15/21: `Plan a family walk`; a moved day in the accent color `Sat 19 Dec → Sun 20 Dec`; for Inbox `Plan a family walk · Sat 19 Dec` |
| Two choices | cards at least 80 tall, gap 9, padding 16: title 16.5, line 14 below it, chevron on the right |
| `Only this time` | `Next walk · Sat 26 Dec`: this day becomes a task of its own, the series goes on |
| `This and future` | `Next walk · Sun 27 Dec`; for Inbox `End the series. Keep one undated task.` |
| `Back to task` | 44 tall, centred, accent color: returns to the sheet with the changes |

- Past days never change.
- Changed time spent belongs to its day and is saved without the question (owner, 24 Dec).
- `Delete` on a repeating task asks the same way: `Only this time` skips the day, `This and future` ends the series (owner, 24 Dec).

**Colors and materials.** The sheet, buttons, fields, segmented control, chips and cards follow [Colors](#colors) and [Materials](#materials).

| Part | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Title of the sheet | Manrope w300 | Georgia w400 |
| Task title and note | Manrope, main and secondary text | same |
| `All 7 ›`, repeat rule, `Apply` | accent | accent |
| `Save` | primary button | primary button |
| `Start`, `Stop`, two time fields | secondary button, field | same |
| Running time | `#9ceee2` | `#f2cd8c` |
| Chosen day of the calendar | milky white as a primary button, number `#223854` w600 | `#f2cd8c`, number `#162235` w600 |
| Rules between groups | fade at both ends | full width |

**Motion**

| Movement | Value |
| --- | --- |
| Sheet, thumb, chips | see [Motion](#motion) |
| Time fields, calendar, full lists open | the sheet grows in 260 ms, `cubic-bezier(.22, 1, .36, 1)`; the new part fades in during 180 ms (owner, 24 Dec) |
| Repeat settings, choice of the series | the content crossfades in 180 ms while the height changes in 260 ms (owner, 24 Dec) |
| Reduce Motion | everything changes at once |

On phones up to 345 px wide nothing gets smaller: chips wrap, the note of a choice takes a second line, the content scrolls.

### Inbox

A sheet over the current screen, opened from the header of Today and from Menu. It is for deciding, not for storing: every row can be sent to today, finished or opened.

**What is in the list.** Open tasks without a project (owner, 17 Dec) that have no date or no sphere. Opening and closing the sheet never changes the list. There is no sorting, no counter and no field for adding: tasks are added with `+`.

**Structure, top to bottom:** handle · title and close button · `Added 19 Dec` with the tasks captured today · `Earlier` with the rest · footer with the last action and `View Today →`. Newest first in both groups. A group without tasks is not shown.

| Element | Geometry |
| --- | --- |
| Sheet | from y 98 to the bottom edge, always the same height; only the list scrolls |
| Title, close button | 22 in a row 44 tall; 32 × 32 |
| Group heading | 44 tall, 14 w500, accent color; `Hide` on the right folds the group into `Show 3 ›`. `Earlier` does not fold; 9 above it |
| Row | 57 tall, 16/21, up to two lines; chevron 19 at the right edge; 1 px rule below |
| Open row | card 370 wide (10 past the text on both sides), 110 tall: the same title row, then three secondary buttons 113 × 44, gap 6, text 13 |
| Footer | 61 tall, rule on top; message 13 on the left, `View Today →` 15 on the right |

**Labels and taps**

| Tap | Result |
| --- | --- |
| Row | opens it and closes the one opened before; another tap closes it |
| `+ Today` | sets today. A task without a sphere stays in the list and shows `Today` instead of the chevron; the footer reads `1 added to Today`. A task that has a sphere leaves the list (owner, 24 Dec) |
| `✓ Done` | the task leaves the list; the footer reads `Completed` with `Undo`, which returns it to its place with its previous date |
| `Edit` | the task sheet; after `Save`, `Cancel` or deleting it returns here (owner, 24 Dec) |
| `View Today →` | closes the sheet and shows today |
| Close button, backdrop, pull down | close the sheet |

- A date other than today is shown the same way: `Tomorrow`, `25 Dec` (owner, 24 Dec).
- Empty: `No open tasks` 16 and below it `What you save with + lands here.` 13, in the middle of the list (second line: owner, 24 Dec).
- The message in the footer stays until the next action (owner, 24 Dec).

**Look.** Sheet, card and buttons as in [Materials](#materials): the open row is a card of the panel. Titles of tasks are main text, chevrons caption color, headings, `Today`, `Undo` and `View Today →` accent.

**Motion.** A row opens and closes in 180 ms; a finished task leaves in 180 ms and the list closes up (owner, 24 Dec). With Reduce Motion both happen at once.

### Quick add

Opened with `+` of the bottom bar on every screen; closes back to the same screen at the same place. One field for everything, and the choice between a task, a note and an idea is made by the button (owner, 26 Dec).

**Structure:** handle · title and close button · text field · `One per line` · hint · three buttons.

| Element | Geometry |
| --- | --- |
| Title, close button | 22 in a row 44 tall; 32 × 32 |
| Field | 350 wide, at least 126 tall, 6 below the title row; text 16/24, padding 14, r as a field; grows by lines |
| `One per line` | row 48 tall, 9 below the field: switch 46 × 26, then text 15.5, gap 12 |
| Hint | 14/19, secondary text; 8 above, 16 below |
| Buttons | three in a row, equal, 59 tall, gap 12: name 16 w600, destination 13 below it |

**Labels and behavior**

| State | Switch | Hint | Buttons |
| --- | --- | --- | --- |
| Empty | hidden | `Tasks go to Inbox, notes to Today. Ideas wait.` | cannot be used |
| One line | hidden | same | `Save task` · `Inbox`, `Save note` · `Today`, `Save idea` · `Idea catcher` |
| Two or more lines with text | off | `The first line is the title. The rest goes under it.` | same |
| Same, switch on | on | `Blank lines are skipped.` | `3 tasks` · `Inbox`, `1 note` · `Today`, `3 ideas` · `Idea catcher` |

- The keyboard opens with the sheet, and the sheet stands on it. Placeholder: `What’s on your mind?`
- The switch is off every time; when fewer than two lines remain it turns off and disappears.
- `Save task` creates a task without a date, project and sphere. `Save note` adds a note to the current day with the current time. `Save idea` adds an idea to the [Idea catcher](#idea-catcher).
- After saving the sheet closes and a toast says `Task saved · Inbox`, `3 tasks saved · Inbox`, `Note saved · Today`, `Idea saved · Idea catcher` or `3 ideas saved · Idea catcher`.
- Closing without saving keeps the text until the next opening.
- A tap on `+` inside a project does the same. A task for the project is added with its own `+ Add task`.

**Look.** `Save task` is the primary button and the others are secondary; on the screen of the Idea catcher the primary one is `Save idea`. The field is the common field; the switch as in [Controls](#bottom-sheet-and-controls).

### Floating timer

A panel over the list with the running timer, on every screen with the bottom bar.

| Element | Geometry |
| --- | --- |
| Panel | 52 tall, 10 from the screen edges, 6 above the bottom bar; r F 18 · A 10; padding 18 on the left, 6 on the right |
| Time | 15/18 w500, progress color; from an hour on `1:02:15` (owner, 24 Dec) |
| Title | 14/19, one line, ends with an ellipsis |
| Buttons | three, 44 × 46 each: pause, stop, check; icons 20, 19, 21 |
| Mark of several timers | arrow up 13 after the time (owner, 24 Dec) |

| Action | Result |
| --- | --- |
| Pause | stops the count; the button turns into a triangle, the time into secondary text. The panel stays |
| Stop | saves the time, the task stays open; toast `Time saved · Task still open` |
| Check | saves the time and finishes the task; toast `Task completed · Time saved` |
| Title, one timer | Today, at this task |
| Title, several timers | the sheet `Timers` |

- **Several timers.** Every task can have its own. The panel shows the one touched last, also when it is paused, and carries no number. After `Stop` or the check it goes to the running timer touched last, then to a paused one; without timers it disappears.
- **Sheet `Timers`:** title, close button, `Choose the timer to show on the panel.` 14, then rows 64 tall with a rule on top: title 16, below it `Running · 18:04` or `Paused · 4:12` 13. The timer on the panel has a check at the right edge (owner, 24 Dec). A tap chooses the timer and closes the sheet.
- A time habit uses the same panel without the check: its goal marks the day by itself (owner, 24 Dec).
- The list below gets 58 px more room at its end, so its last row can be reached (owner, 24 Dec). A toast stands 12 above the panel (owner, 24 Dec).
- Sheets, the calendar and the opened summary cover the panel (owner, 24 Dec).

| Part | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Fill | `rgba(46,68,98,.97)` (owner, 24 Dec) | `#22364a` (owner, 24 Dec) |
| Frame, shadow, top line | as a toast (owner, 24 Dec) | as a toast (owner, 24 Dec) |
| Time, check | `#9ceee2` | `#f2cd8c` |
| Pause, stop, title | main text | main text |

**Motion.** Appears and leaves as a toast: 260 ms and 200 ms (owner, 24 Dec). The time changes once a second without movement.

### Calendar

The whole-screen month calendar, opened from the date on Today. Tapping a day shows that day on Today. The layout is approved; the theme mockups do not draw this screen, so its look was drawn anew and accepted (owner, 24 Dec).

**Structure, top to bottom:** title, `Today` and `Close` · `Week | Month` · weekday initials · panel with the months one under another. The header, the switch and the initials stay in place, only the months scroll. There is no bottom bar.

| Element | Geometry |
| --- | --- |
| Title `Calendar` | x 20, 21/24, in a row 44 tall at y 6 |
| `Today`, `Close` | 14/20, touch area 44 tall, 16 between the words, the last one ends at x 370 |
| `Week`, `Month` | segmented control at y 54, x 20 to x 370 (proposed) |
| Weekday initials | y 100 (proposed), 12/17.5, Monday first, above the columns |
| Panel | top 128 (proposed; 82 before the switch: owner, 24 Dec), down to the edge of the screen; months start 20 below its top |
| Month | name 19/21 at x 20, 8 to the first week, 22 after the last one |
| Columns | seven equal, from x 14 to x 376, pitch 52; week pitch 52 |
| Day | circle 36, number 15/22; touch area the whole cell, 50 × 46 |
| Plan dot | 4, 3 below the circle |

**States of a day**

| State | Look |
| --- | --- |
| Usual | number without a circle, main text |
| Has plans | the dot, past days included; 75 %, on the selected day 100 % |
| Today | ring 1.5 inside the circle, progress color; number w600 in the same color |
| Selected | as in the day strip: F smoky circle with a light frame, A brass coin with a dark ring; number w600 |
| Has a photo | the photo fills the circle under a veil `rgba(12,22,36,.47)`; number white w600 with a shadow `0 1 3 rgba(0,0,0,.66)` |
| Photo, today | the same with a ring 2 |
| Photo, selected | the veil at 32 %, the frame outside the circle: F 2 px `rgba(255,255,255,.92)`, A `#ffdf9f` 1.5 px after a dark ring 2 px |

- Today that is also selected looks as selected.
- The name of the current month is in the main text color (F w500), the other names in the accent color (F w300).

**Taps and behavior**

| Action | Result |
| --- | --- |
| Day | the calendar closes, Today shows that day |
| `Today` | selects today and scrolls to it; the calendar stays open |
| `Close` | closes, the day does not change |

- Opens with the month of the selected day at the top.
- Opens in the view used last, in `Month` after a reload (proposed).
- The months run from the first month with a record to 12 months ahead of today (owner, 24 Dec).

**Week** (all values proposed; the content is that of `docs/design-spec.md` 3.3). In the place of the initials stands the week with two arrows, under it seven cards one under another.

| Element | Geometry and text |
| --- | --- |
| Week | row 44 tall at y 94: `21 – 27 Dec`, `28 Dec – 3 Jan`, with the year when it is another one, 15 w500 in the middle; arrows 18 in 44 × 44 at the edges |
| Panel | top 140; cards 16 from its sides and its top, gap 8 |
| Card of a day | card of the theme, padding 10 × 12 and 16 on the right |
| Date | 40 wide: `Mon` 12, number 22/28 in the display font; today w600 in the progress color |
| Load | line of light 4 on a faint track, its length measured by the fullest day of the week; on the right, 84 wide, `3 tasks` or `1 of 3 done` 12. An empty day has only the words `Nothing planned` |
| Tasks | up to three titles 14/20, one line each, with the time before the title; then `+3 more` 12. Four are shown in full |
| Completed task | secondary text, struck through |
| Selected day | frame 1 px in the accent color |

- A tap on a card shows the day on Today and closes the calendar. `Today` selects today and returns to its week.
- The arrows run over the same months as the `Month` view. When the cards are taller than the screen, the selected day is in view.

**Look** (owner, 24 Dec). The background and the panel are those of secondary screens in [Materials](#materials): F sky with the window light and mist glass, A night paper without engraving. `Today` is in the accent color, `Close` and the initials in secondary text. The months fade at the edges of the panel: 14 at the top, 18 at the bottom.

**Motion.** Today moves to the right and the calendar comes in from the left, 320 ms, `cubic-bezier(.22, 1, .36, 1)`; closing runs back (owner, 24 Dec). A pressed day shrinks to .93 in 120 ms. With Reduce Motion the screens change at once.

**Phones.** Circles, text and week pitch keep their size, the columns get narrower: pitch 42 at 320, 48 at 360, 54 at 402.

### Notes

All day notes in one list, opened from Menu. Reading and editing only: a new note comes from `+` or from Today.

**Structure, top to bottom:** Back and title in one line · panel with the days · bottom bar with `Menu` active (owner, 24 Dec). Newest first, both the days and the notes of a day.

| Element | Geometry |
| --- | --- |
| Back | circle 44 × 44, x 14, y 6, chevron 20 |
| Title `Notes` | x 70, 32/38, on the middle line of the button |
| Panel | top 68; the list starts 22 below it |
| Heading of a day | name 19/24, date 14/20 beside it on the same baseline, gap 9; 24 above, 2 below |
| Note | time 14 in a column 48 wide, gap 10; text 16/23 at x 78; 14 above and below |
| Between notes of a day | rule 1 px; none after the heading and between days |

**Labels**

| Day | Heading |
| --- | --- |
| Today, yesterday | `Today` `Sat, 19 Dec 2026`; `Yesterday` `Fri, 18 Dec 2026` |
| Earlier | `Wednesday` `16 Dec 2026` |
| No notes at all | `No notes yet` 16 and below it `Save one with +, or on Today.` 13 in the middle of the panel (owner, 24 Dec) |

- A note is shown in full with its line breaks. A tap opens the [note editor](#note-editor); after it the list stays at the same place.
- Names of days are in the accent color, dates and times in secondary text, notes in main text. Background, panel and fades are those of the [calendar](#calendar) (owner, 24 Dec).
- On narrow phones only the text column gets narrower.

### Idea catcher

Everything that is not a task yet: an idea is written down in a second and waits as long as it likes (owner, 26 Dec). Opened from Menu; a new idea comes from [`+`](#quick-add). There are no tags, folders and counters, and nothing here reminds of itself on Today.

**Structure, top to bottom:** Back, title and Search in one line · panel: `Remember this?` with one old idea · the months with their ideas · `Grown`, folded · bottom bar with `Menu` active.

| Element | Geometry |
| --- | --- |
| Back, title, panel | as in [Notes](#notes) |
| Search button | circle 44 × 44 at the right edge x 332, y 6; icon 21; the look of Back |
| Heading of a month | name 19/24, year 14/20 beside it on the same baseline, gap 9; 24 above, 2 below |
| Idea | the first line 16/21, up to two rows; under it one row of the rest 13/17 in secondary text, cut with an ellipsis; chevron 19 at the right edge; at least 57 tall, rule 1 px between the ideas of a month |
| `Remember this?` | heading as a month, with the day beside it; the idea is the open card of [Inbox](#inbox) with three buttons 44 tall, gap 6, text 13 |
| `Grown · 3` | 44 tall under a rule, 15, secondary text, chevron 16; its rows in secondary text, on the right 13 what the idea has become |

| Place | Text |
| --- | --- |
| Months | `December` `2026`, the newest first; in a month the last caught idea first |
| Old idea | `Remember this?` `8 Oct`, with the year when it is another one; `→ Task`, `→ Project`, `Keep` |
| What an idea has become | `Task ›`, `Project ›`, `Habit ›`, `Note ›` |
| No ideas | `No ideas yet` 16 and below it `Catch one with +. It can wait here as long as it likes.` 13 in the middle of the panel |

- **`Remember this?`** shows one idea a day out of those older than a month. After any answer the block is gone until tomorrow; `Keep` returns the idea to its month and lets it rest for another month. Without such ideas there is no block.
- **`→ Task`** makes a task in Inbox with one tap: the first line is the title, the rest the note. Toast `Task saved · Inbox` with `Undo`, then `Restored`.
- **`→ Project`** opens [New project](#new-project) with the first line as the name and the rest as the vision; a first line longer than a name is cut after a word, and the vision keeps the whole text (proposed). `Cancel` there leaves the idea as it was.
- An idea that has become something moves to `Grown`, and a tap on it opens what it has become. When that was deleted, the row opens the idea itself (proposed).

**Sheet of an idea.** A tap on an idea opens it whole.

| Element | Geometry |
| --- | --- |
| Header | as in the [task sheet](#task-sheet): `Cancel`, the [switch of the kind](#task-sheet) `Idea`, `Save`; rule below |
| `Caught 24 Dec` | 14, secondary text, 12 below the header; with the year when it is another one |
| Text | field 350 wide, at least 119 tall, 8 below; 16/23, padding 12 × 13; grows by lines |
| `→ Task`, `→ Project` | two in a row, 171 × 44, gap 8, 14 below the field; text 14.5 |
| `Delete idea` | as `Delete note` in the [note editor](#note-editor) |

- `→ Task` and `→ Project` take the text as it stands in the field. Nothing can be saved while the text is empty.
- Toasts: `Idea updated`, `Idea deleted` with `Undo`, then `Restored` (proposed). A pull down keeps the changes as a draft, as in the task sheet.
- The sheet opens without the keyboard.

**Look.** Names of months are in the accent color, years and days in secondary text, ideas in main text. Background, panel and fades are those of the [notes](#notes), the sheet that of the note editor.

**Motion.** `Grown` opens and closes in 180 ms; with Reduce Motion at once.

### Search

One field over tasks, habits, projects, ideas and notes, opened from Menu and from the [Idea catcher](#idea-catcher) (all values proposed; the content is that of `docs/design-spec.md` 2).

**Structure, top to bottom:** Back and the field in one line · panel with the results by section · bottom bar with `Menu` active.

| Element | Geometry |
| --- | --- |
| Back | as in [Notes](#notes) |
| Field | from x 70 to x 370, 44 tall, text 16, frame of a field that takes the caret by itself; `✕` 16 in 44 × 44 at its right edge while there is text |
| Panel | top 68; the results start 22 below it |
| Section | name 19/24 in the accent color, 24 between sections |
| Result | name 16/23; under it the part of the text with the match and the caption, 13/20 in secondary text; at most two lines each; 12 above and below, rule 1 px between results |
| `Show all 12` | 14, accent color, 44 tall; after five results, six are shown in full |

| Place | Text |
| --- | --- |
| Sections | `Tasks`, `Habits`, `Projects`, `Ideas` (owner, 26 Dec), `Project notes`, `Day notes` |
| Caption | task: `Done`, the date with the time, the repeat or `No date`, the project; note: the date with the time or the project; idea: `Caught 21 Dec`, or `Grown`; habit `Archived`; the status of a project that is not in progress |
| Before typing | `Tasks, habits, projects, ideas and notes` 13 in the middle of the panel |
| No results | `Nothing found` 16 and below it `Try another word or fewer words.` 13 |

- The keyboard opens with the screen. A new opening from Menu is empty; `Back` from a result returns to the same place.
- Background, panel and fades are those of the [notes](#notes).

### Note editor

A sheet for one note of a day: time and text, nothing else. Opened by a tap on a note and by `+ Note`. A photo is never part of a note: the photo of the day has its own sheet.

**Structure, top to bottom:** handle · `Cancel`, day and time, `Save` · text · `Delete note` for a saved note. A saved note has the switch `Note` in the header and its time on a line below (owner, 25 Dec).

| Element | Geometry |
| --- | --- |
| Header | as in the [task sheet](#task-sheet): `Cancel` 15 on the left, `Save` 40 tall on the right, rule below (owner, 24 Dec); in the middle the time of a new note 15 with an arrow 14, 44 tall, or the [switch of the kind](#task-sheet) of a saved one (owner, 25 Dec) |
| Time of a saved note | under the header at x 20: 14 with an arrow 14, 44 tall (owner, 25 Dec) |
| Row `Note time` | 58 tall, opens under the header, for a saved note under its time: label 14, field 76 × 44 on the right, text 16 |
| Text | field 350 wide, at least 119 tall, 14 below the header; 16/23, padding 12 × 13; grows by lines |
| `Delete note` | 14, attention color, row 44 tall under a rule, 14 below the field |

| Place | Text |
| --- | --- |
| Time of a new note | `Today · 16:40`; for another day `Fri 18 Dec · 16:40` (owner, 24 Dec) |
| Time of a saved note | `16:15` |
| Placeholder | `What happened or came to mind?` |
| Toasts | `Note saved`, `Note updated`, `Note deleted` with `Undo`, then `Restored` |

- A new note takes the current time, also on another day (owner, 24 Dec). A tap on the time opens `Note time`; choosing a time closes the row.
- `Save` cannot be used while the text is empty. `Cancel` drops the changes and returns to the screen the editor was opened from.
- `Delete note` deletes at once and closes the sheet; `Undo` brings the note back with its time.
- The keyboard opens with a new note and the sheet stands on it; a saved note opens without the keyboard (owner, 24 Dec).

**Look.** Sheet, field and buttons as in [Bottom sheet and controls](#bottom-sheet-and-controls). **Motion.** The sheet as everywhere; the time row opens in 180 ms (owner, 24 Dec), with Reduce Motion at once.

### Photo of the day

A sheet with the one photo of the selected day, opened from the photo or `+ Photo` in the day summary. This is the only place where the photo is added, replaced or removed.

| Element | Geometry |
| --- | --- |
| Title, close button | 22 in a row 44 tall; 32 × 32 (owner, 24 Dec) |
| Photo | whole, in its own proportions, in the middle; at most 350 wide and 45 % of the screen tall (owner, 24 Dec; drawn at most 24 %); 10 below the title row, 12 above the buttons; r F 14 · A 10 |
| `Replace photo`, `Remove` | two secondary buttons, 171 × 44, gap 8, text 14; the first with a camera icon 18, the second in the attention color |
| Without a photo | text 14/20, then one button `Choose photo` with the camera icon, 350 × 44, 14 below |

- Text without a photo: `One photo for Sat, 19 Dec. It is shown in the day circle and the day summary.` (owner, 24 Dec; shortened from the layout). The photo has no caption and nothing is read from it.
- `Choose photo` and `Replace photo` open the photo picker of the phone. After the choice the sheet shows the new photo and a toast says `Photo saved`.
- `Remove` closes the sheet; toast `Photo removed` with `Undo`, which brings the same photo back.
- The outline of the photo is that of the photo in the summary, see [Edges and shadows of parts](#edges-and-shadows-of-parts). On phones up to 345 px wide the texts of the two buttons stay in one line.

### All habits

The list of every habit, opened from Menu: to find one, to set the order for Today, to edit, archive and restore. Habits are marked on Today and on the [habit page](#habit-page), not here. The layout is approved; the theme mockups do not draw this screen, so its look was drawn anew and accepted (owner, 24 Dec).

**Structure, top to bottom:** Back and `+` · title and the switch `Part of day / Spheres` in one line · panel with the groups, a hint and `Archive` · bottom bar with `Menu` active (owner, 24 Dec).

| Element | Geometry |
| --- | --- |
| Back, `+` | circles 44 × 44, y 6, x 14 and x 332; sign 20 |
| Title | x 20, 27/31, in a line 44 tall at y 62 |
| Switch | common segmented control 40 tall, right edge at x 370; parts as wide as their text, padding 10 |
| Panel | top 116; the list starts 20 below it |
| Heading of a group | as a heading on [Today](#today): 11/16 caps, 18 above, 4 below; in `Spheres` with the dot of the sphere |
| Row | at least 62 tall, 1 px rule between the rows of a group |
| Icon | tile 38 × 38, r F 15 · A 7, glyph 20, stroke 1.9 |
| Name, plan | x 70; 15/20 and 12/16, 3 between them; a long text takes more lines and the row grows |
| Week | seven dots 6, gap 3, right edge at x 334; states as on Today, ring of today 1 px |
| `···` | touch area 44 × 44, three dots 20 wide, right edge at x 370; takes the place of the chevron (owner, 24 Dec) |
| Hint | 12/16, caption color, 14 below the last row |
| `Archive` | row 44 tall under a rule, 22 below the hint; text 15, chevron 16 at the right |

**Labels**

| Place | Text |
| --- | --- |
| Plan | days, then the goal: `Every day`, `Mon, Wed, Fri`, `Weekdays · 15 min`, `Every day · 6 glasses`, `Every day · At most 2 cups` |
| Habit of several spheres | under each of them, with the others in the plan: `Every day · Also in Family`; with three or more `Also in Family, Home` (owner, 24 Dec) |
| Hint | `Order here is the order in Today. Hold a habit to move it.`; in `Spheres` `Order in Today is set in Part of day.` |
| Archive | `Archive · 2`; in a row `Ended 5 Dec`, `Ended 14 Oct · At most 2 cups` |
| Habits without a sphere | a group `No sphere` at the end (owner, 24 Dec) |

**Taps and behavior**

| Action | Result |
| --- | --- |
| Row | the habit page |
| `···` | small menu: `Edit habit` opens the [habit form](#habit-form) over the list (owner, 23 Dec), `Archive` with `Keeps history`, `Delete` with a confirmation, as on the habit page |
| Hold a row in `Part of day` | the row rises on a panel of a toast and follows the finger, 2 % larger; its place stays open under a dashed frame. It can also be moved to another part of the day, which changes the part of the habit (owner, 24 Dec) |
| Switch | regroups the list; the choice is kept on the device |
| `Archive` | opens and closes the list of ended habits; closed on every opening |
| `Restore` | the habit returns to its part of the day with all its marks (at the end of the part; owner, 24 Dec); toast `Habit restored` (owner, 24 Dec) |
| `+` | a new habit |

- Groups follow the order of Today: `Morning`, `Day`, `Evening`, `Any time`; spheres follow the order of the Spheres screen. An empty group is hidden.
- Rows of the archive have the icon and the text at 60 %; `Restore` is a secondary button 36 tall, padding 12, in full strength. There are no dots and no `···`.

**Empty state.** In the middle of the panel, 96 below its top and without the switch: icon tile 72, r F 22 · A 14, glyph 34 · `No habits yet` 22/28, 18 below · `Small things you want to come back to. They appear in Today with a week of dots.` 15/20 · primary button `New habit` 44 tall, 20 below · three chips 40 tall: `Morning walk`, `Water`, `Read 20 min`. A chip opens the form already filled in with the name, the icon and the tracking.

**Look** (owner, 24 Dec). Background, panel and fades are those of the [calendar](#calendar). The tile is filled with the habit color: F 24 % on the glass, A 16 % on `#1c2e40`, pressed in, with an engraved frame. The habit color is lightened as on the habit page. Names are Manrope w400 in both themes.

**Motion.** A row rises in 120 ms, the others make room in 180 ms (owner, 24 Dec); the archive opens in 180 ms (owner, 24 Dec). With Reduce Motion rows change places at once.

**Phones.** On phones up to 345 px wide the padding of the switch is 8; names and plans wrap.

### Habit form

A sheet for a new habit and for an existing one, opened by `+` and by `Edit habit`. Five questions: name and icon, how to mark, on which days, when, for which sphere. There is no type for giving something up: the wanted behavior becomes the name.

**Structure, top to bottom:** handle · `Cancel`, title, `Save` · icon and name · `Track` with the goal · `Days` · `Part of day` · `Spheres` · `Project` · `In Today`.

**Geometry.** Counted from the top of the sheet.

| Element | Geometry |
| --- | --- |
| Header | as in the [task sheet](#task-sheet), without `···` (owner, 24 Dec) |
| Icon button | 52 × 52, x 20, y 92, r F 15 · A 7, glyph 24 |
| Name | field 288 × 52, 10 to the right of the icon, text 17, padding 14 |
| Label of a group | 13/17.5 w500, 18 above, 8 below |
| `Track`, `Part of day` | segmented controls 350 × 40, three and four equal parts |
| Goal | 10 below `Track`, 44 tall: `At least / At most` 139 wide, number 74 wide in the middle of its field, then the unit field or `min a day` 15; gap 8 |
| Explanation | 13/17.5, caption color, 8 below its control |
| Days | seven circles 42, spread over the width; letters 14, chosen w600 |
| Spheres | chips 34 tall, gap 8; `All 7 ›` on the right of the label, as in the task sheet (owner, 24 Dec) |
| `Project` | row 48 tall under a rule, 14 below the chips; text 15, value on the right |
| `In Today` | card of the theme, padding 2 × 12, with the row of the habit as on Today |

**Icon and color.** The icon button opens a card under the name, 10 below it, padding 10; another tap closes it.

| Element | Geometry |
| --- | --- |
| Icons | twelve, six in a row, 44 tall, gap 4, glyph 24; the chosen one in the habit color on the same color at 22 % |
| `All icons ›` | row 40 tall, 14, accent color; opens the full set by groups in place (owner, 24 Dec) |
| Colors | the ten colors of the palette in one row: circle 24, touch area 33 × 44; the chosen one with a ring 2, 2.5 outside (owner, 24 Dec; the layout has six) |

**Labels**

| Place | Text |
| --- | --- |
| Title | `New habit`; an existing one `Habit` with the [switch of the kind](#task-sheet) (owner, 25 Dec) |
| Name | placeholder `Habit name` |
| `Track` | `Yes / no`, `Count`, `Time` |
| Under `Yes / no` | `Mark it when it is done. For something to avoid, name what you want instead: “Phone-free breakfast”.` |
| Goal | `At least`, `At most`; placeholder of the unit `glasses, km, pages`; for time `min a day` |
| Under `Days` | `Every day`, `Weekdays`, `3 days a week` |
| `Project` | `None ›` or the name of the project |

**Behavior**

- A new habit starts with the leaf icon, `Yes / no`, every day and `Any time`. Switching to `Count` suggests 3, to `Time` 20 minutes. From a sphere or a project that sphere or project is already chosen.
- The goal is for one day; the number and the unit are free. `At most` is for a limit. The step of `−` and `+` on Today is always 1, another amount is entered by a tap on the value.
- One day always stays chosen. Several spheres can be chosen, one project or none; a tap on `Project` opens the list in place (owner, 24 Dec).
- `In Today` follows every change at once and cannot be tapped. A new habit has empty dots (owner, 24 Dec).
- `Save` cannot be used while the name or, for `Count` and `Time`, the number is empty (the number: owner, 24 Dec). `Cancel` drops the changes.
- A changed goal and changed days count from today on; past days keep what they had (owner, 24 Dec).
- Every habit counts toward the balance of its spheres; the form has no switch for it. Archiving and deleting are in `···` of the list and of the habit page.

**Look.** Sheet, fields, controls, chips and cards as in [Bottom sheet and controls](#bottom-sheet-and-controls). Chosen days are filled with the habit color, letter `#182638`; the others look as a chip. **Motion.** The goal row and the icon card open as the time fields of the task sheet; a new color crossfades in 180 ms (owner, 24 Dec). With Reduce Motion everything changes at once.

**Phones.** The whole form fits on 390 × 844 while the icon card is closed; otherwise it scrolls under the header. On phones up to 345 px wide the day circles are 38 and the unit moves to its own line.

### Habit page

Opened from a habit in `All habits`, on Today, or on a sphere. Shows how the habit is kept over the year and the month. No streaks, no percentages, no red.

**Structure, top to bottom:** Back and `···` · icon, name, caption · year map (for looking only) · month calendar with arrows · one line about the current week.

**Geometry.** Drawn with side margins of 16; the margin is 20 as on every screen, and the numbers below include it.

| Element | Geometry |
| --- | --- |
| Back, `···` | 44 × 44 circles, y 6, at x 14 and x 332; chevron 20, three dots 20 wide |
| Icon | tile 46 × 46, x 20, y 79, glyph 24, stroke 1.9; radius F 15 · A 7 (owner, 24 Dec) |
| Name | x 78, y 76; 27/30, F Manrope w300 ls −0.4 · A Georgia w400 ls −0.5; two lines at most, then an ellipsis (owner, 24 Dec) |
| Caption | x 78, y 111, 13/17.5; dot 7, then text 6 after it |
| Panel | top 142, 14 below the caption; grows with a second line of the name or the caption (owner, 24 Dec). Content starts 24 below its top |
| Year, "N of M days" | y 166, 13/17.5; year w600 on the left, count w400 on the right |
| Year map | y 192, 350 × 45; one column per week, seven rows from Monday; 53 columns, gap 1.5, cell 5.1, r 1.5 |
| Month initials | y 241, 11/15, at the column of the first day of the month |
| Month, "N of M days" | block 44 tall at y 279; name 13 w600, count 13 w400, 2 between them |
| Month arrows | 44 × 44 each, at x 294 and x 338; chevron 20 |
| Weekday initials | y 327, 11/15, Monday first |
| Days | circle 30 in a cell 46.6 × 40, column pitch 50.6, week pitch 46; first week at y 347; number 12, w500, on a reached goal w600 |
| Today | ring 2 px, 2 px outside the circle |
| Week line | 13/17.5, 10 below the last week |
| Bottom bar | as on the main screens, `Menu` active (owner, 24 Dec) |

On other widths the year cells and the day columns stretch; circles, text and gaps keep their size. Year cell: 3.8 at 320, 4.6 at 360, 5.4 at 402. The panel scrolls when the content is taller.

**Labels**

| Place | Text |
| --- | --- |
| Caption | sphere, days, then the goal or the part of day: `Health · Every day · 6 glasses`, `Health · Mon, Wed, Fri · 20 min`, `Health · Every day · At most 2 cups`. Several spheres are joined with a comma (owner, 24 Dec) |
| Counts | `201 of 352 days`, `8 of 18 days` |
| Week line | `This week 3 of 5 days so far`; only under the current month |
| Day sheet | title `Tue 15 December`; below it `Changing a past day` or `Today` |
| First day of a new habit | `Starts today` instead of the month count; no year count, no week line (owner, 24 Dec) |
| Month before the plan began or without planned days | `No planned days` (owner, 24 Dec) |

**What counts**

- M is the number of planned days from the start of the habit up to today; days of the future are not included. Today joins N and M only when its goal is reached.
- A yes/no day without a mark is neutral: it looks the same as `Not done`.
- `At most`: a day within the limit is kept, a day above it looks like a day that is not done. A past day without a record counts as kept (owner, 24 Dec). Today stays open until the day ends (owner, 24 Dec).

**States of a day**

| State | Month | Year map |
| --- | --- | --- |
| Goal reached | full circle of the habit color, dark number | full color |
| Part of the goal | neutral circle filled from below to the share of the goal at 50 % of the color | mix of the color and the neutral cell, always the same strength, 35 % of the color |
| Nothing done | neutral circle | neutral cell |
| Today | as above plus the ring | cell with a 1 px outline |
| Future | empty circle with a 1 px line | nothing |
| Not planned, or before the start | number without a circle, caption color, no tap (owner, 24 Dec) | neutral cell at 38 % (owner, 24 Dec) |
| `At most`, today | filled from below by the used part of the limit (owner, 24 Dec) | neutral cell |

**Colors.** Everything not listed follows [Colors](#colors) and the project screen in [Materials](#materials): header text, captions, panel, bottom bar, sheet, buttons.

| Part | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Header background | sky and window light of the project screen | night paper of the project screen, no engraving |
| Habit color on this page | the stored color with 30 % white (owner, 24 Dec) | the stored color with 22 % `#faf0e0` (owner, 24 Dec) |
| Year, month name | `#e2f2ff` | `#f2cd8c` |
| Counts, caption, week line, arrows | `#dceaf7` | `#b0becb` |
| Weekday and month initials | `#d3e2f1` | `#8b9cae` |
| Neutral circle and cell | `rgba(232,246,255,.18)`, light line on top (owner, 24 Dec) | `#24384c`, pressed in (owner, 24 Dec) |
| Future circle | 1 px `rgba(232,246,255,.30)` (owner, 24 Dec) | 1 px `#e6cb9948` (owner, 24 Dec) |
| Ring of today | `#f7fbff` | `#f2cd8c` (owner, 24 Dec) |
| Number on a full circle | `#223854` (owner, 24 Dec) | `#162235` (owner, 24 Dec) |
| Round buttons | `rgba(238,248,255,.12)`, no frame | `#1c2e40`, frame `#e6cb9938` |
| Icon tile | habit color at 24 % (owner, 24 Dec) | habit color at 16 % over `#1c2e40`, frame `#e6cb9938`, pressed in (owner, 24 Dec) |
| Arrow that cannot be used | 28 % | 28 % |

The softened color keeps the number readable: at least 4.9 : 1 on each of the ten habit colors. The stored colors alone go down to 3.1 : 1.

**Materials.** Shared values are in [Materials](#materials), column of secondary screens.

| Part | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Behind the header | sky, warm pool and beam; no landscape, no Cloud Shadow | night paper; no engraving, no grain |
| Panel | glass body, grain, sheen, pearl edge, two shadows to the left | paper, grain, brass edge, shadow |
| Day circles | flat, top line `rgba(246,252,255,.22)` | pressed in: inner `0 1 2 rgba(5,12,22,.38)` |
| Year cells, level inside a day | flat, no edge | same |
| Icon tile | flat, no frame | pressed in: inner `0 2 5 rgba(5,12,22,.45)`, frame |

**Taps**

| Tap | Result |
| --- | --- |
| Past day or today | opens the day sheet |
| Future day, day outside the plan, year map | nothing |
| `‹` `›` | the previous or next month. The year map and its count follow the year of the month (owner, 24 Dec). `›` stops at the current month, `‹` at the month the habit began (owner, 24 Dec) |
| `···` | menu: `Edit habit` (opens the habit form), `Archive` with `keeps history`, `Delete` (the [small menu](#bottom-sheet-and-controls); order and look: owner, 24 Dec) |
| Back | the previous screen, at the same place |

**Day sheet.** The common bottom sheet with a title.

| Element | Geometry |
| --- | --- |
| Sheet | F 241, A 242 tall for a count or a time; 158.5 for yes/no (owner, 24 Dec); handle, title 22/26 at 29 below its top, caption 13/17.5 |
| Stepper (count, time) | two circles 48 × 48 with signs 20, 18 to the value; value and goal `4 / 6`, F Manrope 30 w300, A Baskerville 30; block centred, 14 below the caption |
| Unit | 12, 2 below the stepper: `glasses`; for a limit `at most 2 cups` (owner, 24 Dec) |
| `Done`, `Not done` (yes/no) | two buttons in a row, 171 × 44, gap 8, text 15; w600 when chosen. `Done` takes the habit color; `Not done` takes the neutral fill of a chosen segment: F `rgba(242,250,255,.22)`, A `#263b50` with frame `#e6cc9d42` (owner, 24 Dec) |
| `Done` that closes the sheet (count, time only) | primary button, full width, 44 tall, 16 below |

- Every tap is saved at once and the page behind changes with it.
- Yes/no: a tap on `Done` or `Not done` also closes the sheet (owner, 24 Dec). Count and time: `Done` closes it. The backdrop and a pull down close every sheet without a change.
- One tap on `−` or `+` changes a count by 1 and a time by 5 minutes (owner, 24 Dec); a value never goes below 0 and may exceed the goal. When the goal is reached the value takes the habit color.
- A tap on the value opens the number keyboard for an exact amount (owner, 24 Dec).

**Motion.** The layout has no motion of its own; the common rules of [Motion](#motion) apply to the sheet, presses and buttons. The rest is accepted by the owner with the page.

| Movement | Value |
| --- | --- |
| Another month | the new month appears in 220 ms, `cubic-bezier(.22, 1, .36, 1)`, with a 12 px shift from the side of the arrow; header, year map and weekday row stand still unless the year changes (owner, 24 Dec) |
| Level in a day | 260 ms, same curve; reaching the goal changes the color in 180 ms (owner, 24 Dec) |
| Page itself | opens like every secondary screen; the year map and the calendar do not animate on opening (owner, 24 Dec) |
| Reduce Motion | everything changes at once |

### Menu

The fourth tab: a door to the parts that have no tab of their own. Everything that works is a tile, everything planned is one quiet list below.

**Structure, top to bottom:** title and the Settings button · tiles, two in a row · `Coming soon` with the number of planned parts · their groups with names only · bottom bar with `Menu` active. The parts lie on the sky; there is no panel and no pull-down summary.

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Title | y 14, 36/38 w300 (owner, 24 Dec) | Georgia 37 (owner, 24 Dec) |
| Settings button | circle 44 × 44, x 332, y 11; gear 21 (owner, 24 Dec); fill `rgba(238,248,255,.12)`, no frame | same place; `#1c2e40`, frame `#e6cb9938` |
| Search button (proposed) | circle 44 × 44, 8 to the left of the Settings button, look of that button; icon 21 | same |
| Tiles | first row y 88, second y 194; 170 × 96, gap 10, r 18 | r 10 |
| In a tile, centred | icon 26, stroke 1.6, progress color; 9 below it the name 16/20 w500 | name Georgia 16/20 |
| `Coming soon · 6` | 50 tall, 24 below the tiles, a rule above and below; 16, secondary text; no chevron, not a button | same |
| Heading of a group | 17/22 w500, indented 4; 22 above, 10 below | Georgia 18/22, accent color |
| Block of a group | padding 16, r 16; names 14/17 in secondary text, two in a row, 16 between the lines | r 8 |
| Fill of a block (owner, 24 Dec) | `rgba(46,68,98,.40)` | `rgba(19,32,47,.80)`, frame `#e6cb9922` |

**Order and labels**

| Group | Items |
| --- | --- |
| Tiles | `Habits`, `Inbox`, `Idea catcher` with a light bulb, `Notes` (owner, 26 Dec) |
| `Mind & Time` | `Events & Trips` |
| `Money & Stuff` | `Shopping`, `Subscriptions` |
| `Care & Calm` | `Medicine`, `Pets`, `Breathing` |

**Taps.** `Habits` opens [all habits](#all-habits), `Inbox` its [sheet](#inbox) over Menu, `Idea catcher` the [ideas](#idea-catcher), `Notes` the [notes](#notes), the search button the [search](#search), the gear the [settings](#settings). Planned names do nothing and do not react to a touch. A planned part becomes a tile when it is built.

**States**

| State | Look |
| --- | --- |
| Items hidden in [Menu items](#menu-items) | the tiles close up, an odd last tile keeps its width; the number after `Coming soon` counts only what is shown; an empty group and an empty `Coming soon` disappear |
| Everything hidden | one card 350 wide, r F 18 · A 10, 24 below the title: `All items are hidden` 16/21, `Open Settings to show them again.` 14/20, secondary button `Open Settings` 44 tall (owner, 24 Dec) |

**Look** (owner, 24 Dec). Frosted Light: the colour of the underlying lake continues across all four tiles as the list scrolls. Soften it with blur 17 and saturation 1.19 beneath the tint. Every tile is lit from the sun on the horizon (owner, 26 Dec): body `rgba(35,58,87,.43)` to `rgba(32,54,81,.62)`, glow r 190 from the upper inner corner `rgba(255,239,214,.26)`, `rgba(220,241,255,.075)` at 46 %, gone at 78 %, in the second row at 48 % strength. Rim 1 px, r 150 at the same corner, `rgba(255,250,237,.68)` to `rgba(230,250,255,.11)` at 60 %, then transparent. Inside: top line `rgba(237,249,255,.42)`, bevel `0 5 6 −5 rgba(216,236,255,.26)`, bottom line `rgba(193,224,255,.10)`. Shadow `3 6 15 rgba(11,25,48,.20)` falls away from the sun. The lake of [Spheres](#spheres) moved up so that the horizon is at y 80, between the title and the tiles, with its slow movement. Celestial Atlas: night paper with the astrolabe arcs and gold dust of Spheres, without a figure. Tiles are the dark card of [Colors](#colors).

**Motion.** A pressed tile shrinks to .96 in 140 ms. With Reduce Motion only its fill changes (owner, 24 Dec). **Phones.** Tiles and columns stretch; up to 345 px wide the title is 32 and the names in tiles 15.

### Settings

A sheet over Menu, opened with the gear. A choice works at once, there is nothing to save.

**Structure, top to bottom:** handle · title and `Done` · `Personalisation`: theme, moving light, menu items, task notes · `Data & access`: data, agents · `Sign out`.

| Element | Geometry |
| --- | --- |
| Sheet | from y 104 to the bottom edge, 740 tall in all its pages; only the content scrolls |
| Header | 52 tall: title in the middle as in the [task sheet](#task-sheet), `Done` 15 w600 in the accent color on the right, rule below; in a page also `‹ Back` 15 on the left |
| Heading of a group | F 17/22 w500 · A Georgia 18/22 in the accent color; 24 above (18 under the header), 10 below; indented 4 |
| Block | card 350 wide, r F 18 · A 10, side padding 14 |
| Row | 54 tall, text 16/20; value 13 in secondary text and a chevron 15 at the right; a rule between rows |
| `Theme` | 98 tall: the name, 10 below it a common segmented control 40 tall over the full width (owner, 24 Dec) |
| `Moving light` | 60 tall: name 16/20, caption 13/16, switch at the right (owner, 24 Dec) |
| `Sign out` | text 15 in the accent color in the middle, 44 tall, 22 below the last block (owner, 24 Dec) |

**Labels**

| Row | Value or caption | Opens |
| --- | --- | --- |
| `Theme` | `Frosted Light`, `Celestial Atlas` | changes the theme at once, the sheet stays open |
| `Moving light` | `Clouds and light drift slowly` | on by default; see below |
| `Menu items` | `10 of 10` | [Menu items](#menu-items) |
| `Task notes` | `Note button` or `Two lines` | [Task notes](#task-notes) |
| `Data` | `Export & import` | the screen [Data and backups](#data-and-backups) |
| `Agents` | `Manage access` | the screen [Agents](#agents) |

- `Moving light` is one switch for all slow ambient movement of the theme (owner, 24 Dec): Cloud Shadow and the landscape in Frosted Light, light on the foil in Celestial Atlas. Window light, pearl edge and grain are parts of the themes and have no switches. There is no switch for quieter transitions: Reduce Motion of the phone does that, and with it `Moving light` is off and cannot be used (owner, 24 Dec).
- `‹ Back` returns to the list at the same place; `Done`, the backdrop and a pull down close the whole sheet.
- `Data` and `Agents` are screens (owner, 24 Dec). Their Back returns to the open settings (owner, 24 Dec).
- `Sign out` ends the session at once and shows [Sign in](#sign-in-and-out). It asks nothing, because nothing is lost (owner, 24 Dec).
- `Task effort` is added here when it is built.

**Motion.** A page slides in from the right in 260 ms, `cubic-bezier(.22, 1, .36, 1)`, and back the same way (owner, 24 Dec). A change of theme crossfades in 240 ms (owner, 24 Dec). With Reduce Motion both change at once.

### Menu items

A page of the settings: which parts are shown in Menu.

| Element | Geometry |
| --- | --- |
| Text | 14/20, secondary, 14 below the header: `Choose what appears in Menu. Hiding an item keeps its data.` |
| Groups | `Available now`, then the groups of [Menu](#menu) in the same order; block as in [Settings](#settings) |
| Row | 48 tall, name 16, common switch at the right |
| `Show all` | secondary button 350 × 44, 14 below the last block |

- A switch works at once. The number in Settings shows how many are on: `8 of 10`.
- `Show all` turns every switch on; when all are on it cannot be used (owner, 24 Dec).
- Hiding never deletes anything, and a hidden part keeps working: its reminders and its rows on Today stay (owner, 24 Dec).

### Task notes

A page of the settings: how the note of a task is shown on Today.

| Element | Geometry |
| --- | --- |
| `In Today` | two rows 54 tall, text 16; the chosen one has a check 16 in the progress color |
| `Preview` | a card with one task drawn as on [Today](#today), with its note shown in the chosen way |

| Choice | On Today |
| --- | --- |
| `Note button` (default) | `Note` in the caption; a tap opens the note under the title |
| `Two lines` | the first two lines of the note, 14/20, under the caption, cut with an ellipsis; a tap on them unfolds the whole note (owner, 24 Dec) |

The example is `Pick up the prints` with the note `Ask for matte paper and check the blue against the original. The shop closes at six.` (owner, 24 Dec). A choice changes the preview at once.

### Agents

Which AI agents may work with the records, opened from Settings.

**Structure, top to bottom:** Back and title in one line · panel with `Connected agents` and `Connect an agent` · bottom bar with `Menu` active. Without agents the two groups change places.

| Element | Geometry |
| --- | --- |
| Back, title, panel | as in [Notes](#notes): circle x 14, y 6; title x 70, 32/38; panel top 68 (owner, 24 Dec) |
| Heading of a group | as in [Settings](#settings), 22 below the panel top and 24 below a card; number of agents 12 at the right |
| Card | dark card 350 wide, r F 18 · A 10, padding 15 |
| Row of an agent | 66 tall; name 15/19, F w500 · A Georgia; beside it the access pill 21 tall, 11 w500; 4 below `Last used today, 18:15` 12.5/16; chevron at the right |
| Pill | `Read & write` in the progress color with a frame of it; `Read only` in secondary text |
| Text of the guide | 13/19, secondary |
| Address | field 50 tall, r of a field, monospace 13, one line with an ellipsis; `Copy` 32 tall, 13 |
| Steps | 13/17, 7 between them, 12 below a rule; numbers in the accent color |

**Labels**

| Place | Text |
| --- | --- |
| Guide | `Connect Claude, Codex or ChatGPT to Ursa over MCP. Agents can never erase data or see photos.` |
| Steps | `Paste this address in your agent’s MCP settings.` · `Sign in to Ursa when the browser opens.` · `Choose Read only or Read & write.` |
| After `Copy` | the button reads `Copied` for 2 s (owner, 24 Dec) |
| No agents | `No agents connected yet. Copy the MCP address to link one.` 14/20 |
| Server not set up | the card holds only `Agent sign-in is not configured on the server yet.` |
| Never used | `Not used yet` (owner, 24 Dec) |

**Sheet of an agent**, opened by a tap on its row: title 22 with the close button · `Read & write · Last used today, 18:15` 14/20 · what it may do, in a field-colored block r 12 · A 8, padding 10 × 13, text 15/20 · note 12/16 · two buttons 350 × 44, gap 8.

| Access | Lines |
| --- | --- |
| `Read & write` | ✓ `View tasks, habits, projects and spheres` · ✓ `Add, complete, move and archive tasks; mark habits` · – `Cannot erase data permanently or view photos` |
| `Read only` | ✓ `View tasks, habits, projects and spheres` · – `Cannot change anything or view photos` (owner, 24 Dec) |

- Note: `To change access level, disconnect and connect again.`
- `Disconnect agent` is a dangerous button, `Done` a secondary one. The first tap changes them to `Confirm disconnect — revoke now` and `Cancel`; the second one takes the access away at once, closes the sheet and says `Claude Desktop disconnected` (toast: owner, 24 Dec). There is no `Undo`: the agent has to be connected again.

### Data and backups

Opened from Settings: a copy of all records in a file, and erasing.

**Structure, top to bottom:** Back and title `Data & backups` in one line · panel with the card `Backup & restore` and the framed card `Danger zone` · bottom bar with `Menu` active.

| Element | Geometry |
| --- | --- |
| Back, title, panel, headings | as in [Agents](#agents); heading of `Danger zone` in the attention color |
| Card | dark card 350 wide, r F 18 · A 10, padding 15 |
| First line | 12.5/18: `Cloud synced` w500 in the progress color with a dot 7, at the right `Last backup: 14 Dec, 20:10`; on narrow phones the second part goes to the next line |
| Number | `412` F 26/30 w300 · A Baskerville 28/30, `records` 15 beside it; 8 below the first line |
| Text | 13/19, secondary |
| Buttons | 44 tall over the width of the card, gap 8, 14 below the text; the first is the primary button |
| `Danger zone` | no fill, frame 1 px of the attention color; text 13/19, one dangerous button |

| Place | Text |
| --- | --- |
| Text of the first card | `Tasks, habits, projects, spheres, milestones, day notes and ideas in one portable JSON file.` |
| Buttons | `Download backup`, `Upload from file…` |
| `Danger zone` | `Clears all records in the app. Server backups and settings stay intact so you can still restore.`, `Erase all records…` |
| Without a connection | `Not synced` in the attention color instead of `Cloud synced`; upload and erase cannot be used (owner, 24 Dec) |
| Never downloaded | `No backup yet` (owner, 24 Dec) |
| Toasts | `Saved ursa-app-2026-12-19.json`, `Uploaded 17 of 17 changes`, `Erased. Server backups are intact.` |

`Last backup` is the last downloaded file, not the copy on the server (owner, 24 Dec).

**Upload.** The file is read first and nothing changes until the second tap.

| Element | Geometry and text |
| --- | --- |
| Title | `Upload from file?` 22 with the close button |
| Text | 14/20: `ursa-app-2026-12-18.json · 426 records inspected. Nothing already in Ursa will be erased.` |
| Three tiles | 111 × 64, gap 8, r F 12 · A 8, field color; number F 24 w300 · A Baskerville 25, caption 12: `+14` `New` in the progress color, `3` `Updated`, `409` `Unchanged` |
| Buttons | primary `Upload 17 changes`, secondary `Cancel`; 44 tall, gap 8 |

- Nothing new in the file: `Everything in this file is already in Ursa.` and one button `Done` (owner, 24 Dec).
- A wrong file: `This is not a file from Ursa.` and `Choose another file` (owner, 24 Dec).

**Erase.** One sheet with a typed word.

| Element | Geometry and text |
| --- | --- |
| Title | `Erase 412 records?` 22 with the close button |
| Text | 14/20: `This cannot be undone inside the app. Server backups and settings stay intact.` |
| Field | label 13 `Type ERASE to confirm`, input 44 tall, text 16, placeholder `ERASE`; capital or small letters are the same |
| Buttons | 44 tall, gap 8: secondary `Download backup first`, dangerous `Erase all 412 records`, secondary `Cancel` |

- `Erase all 412 records` cannot be used until the word is typed. After erasing the sheet closes, the number becomes `0` and `Erase all records…` cannot be used.
- `Download backup first` saves the file and leaves the sheet open.

### Sign in and out

The door of the application: one password, no names and no registration. There was no mockup; the screen was drawn anew and accepted (owner, 24 Dec).

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Picture | stars of the Bear over the lake, horizon at y 338; the constellation 216 × 129 at y 58 | the Bear with its stars, 216 × 129 at y 58, foil gold; paper as in [Menu](#menu) |
| `Ursa` | y 194, 38/42 w300, in the middle | Georgia 38/42 |
| Card | x 20, y 372, 350 wide, padding 20, r 26, fill of a bottom sheet | r 16, brass frame |
| Field | 44 tall, text 16, placeholder `Password` | same |
| `Sign in` | primary button 44 tall, 12 below the field | same |

| State | Text under the field |
| --- | --- |
| Wrong password | `Incorrect password.` |
| Too many attempts | `Too many attempts. Wait 15 minutes.` |
| No password on the server | `Sign-in is not configured: no password on the server.`; the field and the button cannot be used |
| Anything else | `Something went wrong. Try again.` |

- An error is 12/16 in the attention color, 6 below the field; the frame of the field takes the same color, and the card grows by 20.
- The theme is the last one used on this device. The keyboard opens by itself only on a computer, on the phone after a tap (owner, 24 Dec). Password managers fill the field.
- After signing in the screen that was asked for opens, otherwise Today.
- Signing out returns here without a message. Connected agents stay connected.
- The card stays above the keyboard: on a low screen the picture and the title move up with it (owner, 24 Dec).

### Access of an agent

Shown in the browser when an agent asks to connect, after signing in. There was no mockup for the look; the texts of the two levels follow [Agents](#agents). The screen was drawn anew and accepted (owner, 24 Dec).

**Structure:** the sky with the lake or the Bear · a sheet from y 182 to the bottom edge · no bottom bar.

| Element | Geometry |
| --- | --- |
| Title | 25/31, F w300 · A Georgia: `Claude wants to connect to Ursa`; the name is the one the agent gives |
| Text | 14/20: `After you answer, you will return to claude.ai.` |
| Two choices | cards 350 wide, 88 tall, gap 10, padding 14, r F 18 · A 10; ring 21 at the left, name 16/22, text 13/18. The chosen one has a frame 1 px and a filled ring in the progress color |
| Note | 14/20, 14 below the choices |
| Buttons | primary `Connect`, secondary `Cancel`; 44 tall, gap 8 |

| Place | Text |
| --- | --- |
| `Read only`, chosen at first | `View tasks, habits, projects and spheres. No changes.` |
| `Read & write` | `Also add, complete, move and archive tasks, and mark habits.` |
| Note | `Agents can never erase data or see photos. You can disconnect them at any time in Settings.` |
| Request too old | `This request has expired`, `Start connecting again in the agent app.`, secondary button `Open Ursa` |

`Connect` and `Cancel` both return to the agent. While the answer is on its way the buttons cannot be used.

### Loading, offline and failed save

Common states of every screen. There was no mockup for them; they were drawn anew and accepted (owner, 24 Dec). They never cover the header and the bottom bar, and they never show codes.

| State | When | Look |
| --- | --- | --- |
| Loading | the list is not there after 300 ms (owner, 24 Dec) | grey rows in the places of the real ones: heading 74 × 9, ring 19, lines 13 and 9 tall, r 7, row 58; five rows in two groups. Color F `rgba(238,248,255,.16)` · A `#2f475d`; they breathe between full and 55 % in 1.8 s |
| No connection, records are shown | the last request failed | a notice as the first row of the list: dark card, r F 18 · A 10, F 62 · A 64 tall, icon of a crossed cloud 20 in the attention color, `No connection` 14/18, `Changes will not be saved` 12.5/17, `Try again` 14 w500 in the accent color, 40 tall; 16 below it |
| No connection, nothing to show | the first request failed | in the middle of the panel: the same icon 30, `Could not load the day` 16/21, `Check the connection. Your records are safe.` 14/20, secondary button `Try again` 44 tall |
| Not saved, in a sheet | `Save` failed | the sheet stays open with everything typed. Under the header a strip 40 tall, r F 12 · A 8, colors of a dangerous button: warning sign 18 and `Not saved. Tap Save to try again.` 13.5/18 |
| Not saved, on a screen | a mark, a move or a switch failed | the change goes back and a toast says `Not saved: Buy two shelf brackets` with `Try again` |
| Changed on another device | the record on the server is newer | the newer one is shown and a toast says `Changed on another device. The newer version is shown.` (owner, 24 Dec) |
| Signed out by the server | the session is over | [Sign in](#sign-in-and-out); after it the same screen opens |

- `Could not load` names what is missing: `the day`, `projects`, `spheres`, `habits`, `notes`, `agents`.
- While there is no connection, records can be read and nothing can be changed: `+`, checkboxes and `Save` are at 34 %. The notice leaves by itself when the connection is back.
- A long name in a toast is cut with an ellipsis; the action always stays visible. The toast with `Try again` stays 6 s (owner, 24 Dec).
- **Pull to refresh.** On Today, Projects and Spheres a pull opens the summary and the records are refreshed at the same time. On every other screen with a list a pull of 64 px at the top of the list turns a ring 20 in the accent color, on the panel edge; it leaves when the records arrive (owner, 24 Dec). Records are also refreshed when the application is opened again.
- **Reduce Motion:** the grey rows do not breathe; the notice, the strip and the ring appear at once. Otherwise they fade in 180 ms.

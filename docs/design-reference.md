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
| `(owner, 23 Dec)` | the owner's decision after the approval, with its date in 2026 |
| `(proposed)` | absent from the mockups and derived from the general rules; waits for the owner |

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
| Menu | no panel: tiles lie on the sky | — | — | — |

- The panel top is a fixed number per screen and theme.
- On Today and Projects the open height follows the content; the numbers above are for the listed content. The Today numbers were drawn with the photo of the day at 64–66 px; a larger photo moves them (see [Decisions](#decisions-after-the-approval)).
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

## Today

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Date line | y 64, 13.5/18 | y 69, 13 |
| Inbox icon | 20 × 20, x 350, y 23, stroke 1.55 | same |
| Day strip, closed | y 122, x 16, width 359; weekday 12/16 | y 160 |
| Day strip, summary open | does not move | rises to y 122 |
| Week | Monday to Sunday, always one whole week; the selected day does not move to the centre (owner, 24 Dec) | same |
| Day circle | 30, number 15; y 141–171, 19 above the panel | y 179–209, 15 above the panel |
| Plan dot | below the number | same |
| Grouping row | starts 38 below the panel top, 40 tall; icons 20 × 20, stroke 1.55; active label 13, gap 6; a rule below that fades at both ends. A separate filter button (tasks, habits) stands at the end of the row | same, the rule is full width |
| List | starts 78 below the panel top | same |

Timeline:

| Element | Geometry |
| --- | --- |
| Thread | centred at x 34.5; node 7 × 7, small node 4 × 4, "Now" star 18 |
| Time | 13/20 at x 55 |
| Note text | F 18.5/25 w400 ls −0.15 · A Georgia 19 |
| Task row | 40 tall; checkbox 19 × 19 at x 55; title 16/21 at x 84 |
| Completed line | 34 tall |

Day summary (open):

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Caption | y 200, 10.5 w500 ls 1.8 caps | y 199, 11 ls 2 caps |
| Photo of the day | y 222, r 14, 12 to the text; drawn 64 × 64, larger by decision (owner, 23 Dec): 86 × 86 (proposed) | y 235, r 10; drawn 66 × 66, larger by decision (owner, 23 Dec): 76 × 76 (proposed) |
| Mood | 22 | Georgia 22; empty state 19 |
| Energy | 13.5/18 | 14/19 |
| Waterline | y 329, between the photo and the total; trees above it y 296–326 | — |
| Total | y 332, 24 w300, "tracked" 13 beside it | in the centre of the dial |
| Time by sphere | bar of light: y 366, 230 × 4, gaps 3 | dial 134 × 134 at x 239, y 201 |
| Sphere rows | from y 377, 28 tall; name 14, value 13.5 | from y 342, 31 tall, full width, 1 px rules; 15 |
| "N more spheres" | one row, 14 | same |

## Projects

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Years | plain words: y 60, 24 tall, 15, gap 16; selected w500 with an underline | framed control: y 62, 32 tall, r 10, 1 px border; cells 24 tall, 13, padding 5 × 10, r 7, gap 2 |
| List | starts 36 below the panel top, then padding 4 | same |
| Section heading | 11/16 w500 ls 1.6 caps, count 12; first one at y 164 | same |
| First cards | y 190 | same |
| In focus | horizontal gallery of large cards, drawn 328 × 174; the next card looks in from the right edge | same |
| In progress | two columns of cards, gap 10, card 170 wide, cover on top (drawn 105), title and caption below; body padding 8 / 10 / 9 | same |
| Card text | title 15 w500, caption 12 | title Georgia 15 w400, caption 12 |
| Star | 22 × 22, 8 from the corner of the cover | same |
| Card without a photo | icon tile 40 × 40, r 15, glyph 19 on a calm plate | icon r 7 |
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

## Spheres

| Element | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Period | right edge at x 370, y 20; range 13.5; arrows 24 × 24 | in a 138 × 28 frame, r 10; arrows 20 × 20 |
| Activity hairline | y 87, 3 tall (line 2), gap 3 | y 87, 3 tall, gap 2 |
| Meta line | 12, starts 50 below the panel top (y 148) | same |
| Sphere row | 70 tall, padding 14, gap 14 | same |
| Sphere icon | 38 × 38 circle, glyph 20, stroke 1.75 | 40 × 40 seal, r 10 10 10 3, same glyph |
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

## Project screen

Content, top to bottom: cover with the title, path of the stages with their names, tabs with `+ Note` and `+ Link` in the same row, then on the Project tab the vision, the pinned note, the next step, tasks and habits.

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

## Bottom sheet and controls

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
| Chip | 31.5 tall pill, padding 7 × 12, text 13, dot 7, gap 8 | 33.5 tall |
| Stepper | 40 tall pill, padding 4 × 6, gap 10; buttons 30 × 30, sign 17; value 14 w500, at least 34 wide | same, 1 px frame |
| Toast | side margins 20, 12 above the bottom bar, padding 11 × 14, r 18, text 13.5; action w600 | r 10 |
| Switch | 46 × 26, knob 20 | same |
| Settings row | 60 tall, title 14.5 w500, caption 12 | same |

## Other screens and sheets

One approved layout per screen, drawn before the themes with side margins of 16–18. The tables give what each screen contains and the drawn sizes. Screens measured completely have their own section under [Complete screens](#complete-screens); everything else here is a summary until its screen is measured.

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
| `…` menu | `Make next step`, `Repeat`, `Move to Inbox`, `Delete`; 254 wide, r 17; rows 49 tall, padding 19, icon 19, gap 12, text 15. `Move to Inbox` keeps the project and the spheres |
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
| Habit in the list | 62 tall; icon tile 38, r 12, glyph 20; 12 to the text; name 15, plan 12; seven week dots 6, gap 3; chevron 20. A habit can be dragged to another part of the day. Editing opens straight from the row (owner, 23 Dec) |
| Empty state | icon tile 72, r 22, glyph 34; title 22; text 15/20; button 44 tall; example chips 44 tall |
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
| Captions | `#bcd0e4` | `#8b9cae` |
| Accent | `#e2f2ff` | `#f2cd8c` |
| Progress toward goals | `#9ceee2` | `#f2cd8c` |
| Done | `#b8ecc8` | `#f2cd8c` |
| Needs attention | `#ffd0ab` | `#f0a984` |
| Personal feeling | `#ffd4ab` | `#f2cd8c` |
| Active tab | `#f4f9ff` with a cool glow | `#f2cd8c`, no glow; Today `#ffe7bd` |
| Bottom bar | `#2d4567` | `#101d2d`; Today `#111e2e` |
| "+" fill, icon | Projects and Spheres: even `rgba(246,251,255,.94)`, icon `#273e5c`; Today and secondary screens: `rgba(255,252,246,.98)` at the light, `rgba(226,240,252,.86)`, `rgba(196,220,242,.82)` at the edge, icon `#273e5c` on Today, `#223854` on the others | `#f2cd8c`, icon `#162235`; Today `#e8c99a` |
| Primary button | milky white to `rgba(224,240,252,.88)`, text `#223854` | `#f2cd8c`, text `#162235` |
| Card on the panel | `rgba(238,248,255,.11)`, light line on top | `rgba(26,44,61,.92)` to `rgba(18,33,48,.94)`, frame `#e6cb9938` |
| Field | `rgba(28,44,68,.42)` | `#122030`, frame `#e6cb9948` |
| Segmented track, thumb | `rgba(238,248,255,.10)`, `rgba(242,250,255,.22)` | `#142232d4`, `#263b50` |
| Switch off, on | `rgba(232,246,255,.18)`, `#9ceee2` | `#24384c`, `#f2cd8c` |
| Bottom sheet | `rgba(56,80,114,.94)` to `rgba(42,62,92,.97)` | `#1e3042` to `#132130`, frame `#f0d6a266` |
| Divider | `rgba(232,246,255,.18)`, fades at both ends | `#ecd7b430`, full width |
| Stepper body, buttons, value | `rgba(238,248,255,.10)`, `rgba(242,250,255,.22)`, `#9ceee2` | `#142232d4` with frame `#e6cc9d42`, `#263b50`, `#f2cd8c` |
| Toast | `rgba(46,68,98,.94)`, frame `rgba(240,249,255,.28)` | `#22364a`, frame `#f0d6a255` |

## Materials

Layers from back to front. One light and one grain run through a whole theme. Shadows are written as `x y blur`.

### Light

Frosted Light has one source, high on the right. Every glow, rim and shadow follows from its direction, .68 on a scale from −1 (left) to 1 (right). Celestial Atlas has no window light: its relief is lit from straight above, and a slow light runs over the foil ([Motion](#motion)).

| Part of the light | Today | Project screen and other secondary screens |
| --- | --- | --- |
| Source | x 80.6 % of the width | same |
| Warm pool | ellipse 72 × 44 % at y 14 %: `rgba(255,232,202,.32)`, `rgba(212,238,255,.12)` at 48 %, gone at 76 %. A second one 52 × 38 % at y 46 %: `rgba(255,222,184,.24)`, gone at 70 % | ellipse 72 × 40 % at y 10 %: `rgba(255,232,202,.30)`, `rgba(212,238,255,.10)` at 48 %, gone at 76 % |
| Beam | 68 % wide, 96 % tall, begins 16 % above the screen, turned −22.4° around its top; `rgba(255,240,218,.18)`, `rgba(214,238,255,.07)` at 44 %, gone at 78 %; blur 16, opacity .85 | same width, turn and blur; 88 % tall, begins 14 % above; `rgba(255,240,218,.15)`, gone at 74 % |
| Shade on the far side | ellipse 68 × 72 % at x 18.7 %, y 54 %: `rgba(16,30,54,.26)`, gone at 72 % | none |
| Cloud Shadow | two lobes `rgba(14,28,50,.36)` and `rgba(18,34,58,.28)`; strength by height: .92 at the top, .85 at 48 %, .18 at 68 %, gone at 88 % | none |
| Shadows | fall 9.5 px to the left at full strength; softness 3.55 % of the width, at least 12: 13.8 at 390 | same |

Projects and Spheres have no beam. Their light is the warm glow inside the glass.

### Grain

A still texture of equal numbers of black and white specks. It never moves with the content and is not animated.

| Theme | Today | Other screens |
| --- | --- | --- |
| Frosted Light | over the whole screen; speck .67 px, opacity 0–5.1 %, 2.5 % on average | on the panel, bottom sheet and bottom bar; speck 1 px, opacity 0–3.5 %, 1.8 % on average; tile 180 × 180 |
| Celestial Atlas | on the sky, summary, panel and bottom bar; speck 1 px, opacity up to 6.3 %, 1.8 % on average; tile 260 × 260 | on the panel, bottom sheet and bottom bar; as in Frosted Light |

### Frosted Light: mist glass

| # | Layer | Drawn as |
| --- | --- | --- |
| 1 | Sky, Today | vertical, by `y`: 0 `#294164`, 119 `#45658c`, 232 `#7899b8`, dawn 310 `#edd0ba`, 328 `#6b8aa9`, 437 `#476688`, 662 `#2e486a` |
| 1 | Sky, Projects | 0 `#2b4366`, 70 `#486990`, 108 `#7fa0be`, dawn 124 `#ecd0b9`, 136 `#7b9ab8`, 240 `#4f7092`, 390 `#3a577a`, 500 `#2c4566` |
| 1 | Sky, Spheres | 0 `#2b4366`, 62 `#486990`, 98 `#7fa0be`, dawn 111 `#ecd0b9`, 131 `#6c8cab`, 328 `#466688`, 593 `#345072`, 780 `#283f5e` |
| 1 | Sky, secondary screens | 0 `#2b4366`, 118 `#486990`, 219 `#7898b7`, 464 `#446385`, 844 `#2a4262`; no dawn, no landscape |
| 2 | Landscape | the same lake on all three screens: shore at y 329 on Today, 128 on Projects, 113 on Spheres; treeline on the waterline, umbel stems at the right edge (blur .48, 1.65 and .86 px from far to near), aurora, faint stars. Aurora, stems and lights move slowly on Today and, by decision (owner, 22 Dec), on Projects and Spheres |
| 3 | Light, Cloud Shadow | see [Light](#light) |
| 4 | Blur | the picture behind the panel blurred by 11 px once; stems pass from sharp above the edge to blurred under it. Secondary screens have no blur layer |
| 5 | Glass body, Today | haze `rgba(244,251,255,.15)` from the top left, `rgba(232,246,255,.03)` at 40 %, over smoky blue: `rgba(46,68,98,.44)`, `rgba(44,66,96,.56)` at 28 %, `rgba(42,62,92,.68)` at 72 %, `rgba(42,62,92,.78)` |
| 5 | Glass body, secondary screens | haze `rgba(244,251,255,.14)`, `rgba(232,246,255,.03)` at 40 %, over `rgba(48,70,100,.48)`, `rgba(42,62,92,.72)` at 70 %, `rgba(40,58,86,.82)` |
| 5 | Glass body, Projects and Spheres | even `rgba(54,78,110,.44)`; haze from the top `rgba(244,251,255,.20)`, `.04` at 44 %; warm glow `rgba(255,222,192,.22)` at x 78 %, y 10 %, radius 210 (Spheres 220), gone at 74 % |
| 6 | Sheen | under the top edge at the source: Today ellipse 68 × 24 %, `rgba(255,244,228,.16)`, `rgba(212,238,255,.05)` at 55 %, gone at 78 %; secondary screens 68 × 22 %, gone at 76 %. None on Projects and Spheres |
| 7 | Pearl edge, Today and secondary screens | ring 1.25 px, brightness runs around the panel from 44.9°: warm `rgba(255,250,240,.92)` facing the light, `rgba(244,250,255,.54)` 36° further, `rgba(220,240,255,.06)` at 84°, cool reflection `rgba(182,222,252,.22)` at 178°, `.04` at 232°, `rgba(244,250,255,.46)` at 322°. On secondary screens .50 and .44 instead of .54 and .46 |
| 7 | Edge, Projects and Spheres | even top line 1 px `rgba(246,252,255,.46)`, no ring |
| 8 | Panel shadow | Today `−3.3 −3 16 rgba(12,26,48,.22)` and `−7.1 −8 13.8 rgba(10,22,42,.20)`; secondary screens .20 and .18; Projects and Spheres even, `0 −4 18 rgba(18,32,54,.16)` |
| 9 | List edges | the text itself fades. Today: 6–32 px at the top, 22 px at the bottom. Projects and Spheres: 0–14 px at the top only. Project screen: 0–14 and 18 px. A painted 32 px strip lies above the bottom bar (76 while the panel is moved) |
| 10 | Bottom bar | opaque, top line `rgba(255,255,255,.15)`, Today `.16` |

### Celestial Atlas: engraved chart paper

| # | Layer | Drawn as |
| --- | --- | --- |
| 1 | Night paper | diagonal gradient. Today `#101b2c`, `#1c3244`, `#14263c`, `#101a2d`; other screens `#0e1929`, `#192d40` (45 % on Projects, 42 % on Spheres, 50 % on secondary screens), `#101b2b` |
| 2 | Engraving | Bear on Today, about 189 × 107 at x 130–319, y 35–142; Swift on Projects at x 195–372, y 20–120; star chart on Spheres; gold strokes from `#b88950` to `#f7ddb0`; faint astrolabe arcs; gold dust. Secondary screens have none |
| 3 | Panel paper | opaque diagonal gradient `#213344` to `#142231`; Today `#26394a` to `#162535` |
| 4 | Brass edge | 1 px on top, `#f0d6a294`; Today `#eedbb297` |
| 5 | Panel shadow | `0 −2 4 #010e1c99`, `0 −8 18 #020c1840`; Today `0 −2 3 #010f1d88`, `0 −7 16 #020c1833` |
| 6 | Bottom bar | opaque ink, top line `rgba(255,255,255,.15)`, Today `.14` |

No blur and no transparency in the Atlas panel.

### Edges and shadows of parts

Fills are in [Colors](#colors). A top line is 1 px inside the upper edge.

| Part | Frosted Light | Celestial Atlas |
| --- | --- | --- |
| Handle of the panel | `rgba(205,228,248,.44)`, `rgba(248,253,255,.96)` in the middle | brass `#a37846`, `#ffefc2`, `#c9985c`; Today: raised by `0 1 2 #07101bc4`, top line `#ffffff55` |
| Spark on the panel edge | 1 px, 44 % of the width, `rgba(235,248,255,.65)` in the middle; runs to the right while the panel is pulled | same, `#fff0c778` |
| "+" | Today and secondary screens: shadows `−1.9 2 4 rgba(12,24,46,.34)` and `−8.1 8 13.8 rgba(8,18,36,.48)`, rim 1.4 px lit from the source. Projects and Spheres: glow `0 4 16 rgba(176,214,248,.34)`, top line white | secondary screens `0 3 12 rgba(5,12,22,.45)`; Today, Projects and Spheres none |
| Primary button | `−1.7 2 4 rgba(12,24,46,.32)` and `−6.2 7 13.8 rgba(8,18,36,.40)`, top line white; brightest at x 68 %, y 20 % | `0 3 10 rgba(5,12,22,.42)` |
| Secondary button | top line `rgba(246,252,255,.18)` | same, with a frame |
| Card | top line `rgba(246,252,255,.26)`, Projects .28 | pressed in: inner `0 2 5 rgba(5,12,22,.45)`; on Projects also a light upper frame `#f0d49e62` |
| Field | top line `rgba(246,252,255,.16)` | same, with a frame |
| Segmented thumb | top line `rgba(255,255,255,.24)`, shadow `0 2 6 rgba(6,16,30,.22)` | same |
| Chosen chip | ring 1 px of the progress color | same |
| Switch | track pressed in `0 1 3 rgba(6,14,26,.34)`; knob `0 2 5 rgba(6,14,26,.35)` | same |
| Selected day of the strip | frame `rgba(255,255,255,.88)`, `−1.7 2 6 rgba(12,26,48,.34)`, inner warm light `1.3 1 4 rgba(255,250,240,.46)` | brass coin with a dark ring 3 px `#162134` inside a frame `#ffdf9f` |
| Photo of the day | outline 1 px `rgba(244,251,255,.42)`; `−1.7 2 4 rgba(10,22,42,.34)` and `−5.5 7 10.8 rgba(10,22,42,.42)` | set into the paper: outline `#dcb98755`, `0 −1 2 #050e19`, light below `#ffffff22` |
| Project cover | `−3.3 6 18 rgba(10,22,42,.36)`; the lower 70 % darkens to `rgba(12,24,42,.82)` | same |
| `↓ Now` | `rgba(48,72,104,.94)`, frame `rgba(240,249,255,.36)`, `0 4 14 rgba(12,24,44,.32)` | `#283d51`, frame `#ffdfb062`, `0 2 10 #030e1e88` |
| Star of "Now" | glow 7 px `rgba(255,214,166,.88)` | glow 5 px `#fabe66ad` |
| Bottom sheet | `0 −14 44 rgba(4,12,24,.48)`; screen behind `rgba(6,14,28,.54)` | same |
| Toast | `0 12 30 rgba(4,12,24,.45)`, top line `rgba(246,252,255,.22)` | same |
| Active tab | glow 12 px `rgba(176,220,252,.55)` | none |
| Text over the picture | Today header `0 2 10 rgba(20,36,60,.36)`, list `0 1 4 rgba(18,34,56,.34)`; titles of Projects and Spheres `0 2 12 rgba(24,40,66,.26)` | titles of Projects and Spheres `0 1 8 rgba(8,18,34,.45)` |

**Reduce Transparency:** light, Cloud Shadow, blur, sheen and pearl edge go; the Frosted panel is solid `#385174`, cards on Projects `#425e84`, "+" `#eaf4fc`. **Reduce Motion:** light, glass and grain stay, Cloud Shadow stops.

Materials of the instruments in the summaries (dial, bar of light, sextant, halo, star chart, light veil) are measured with their screens.

## Other phone sizes

- Text, rows, buttons and gaps keep their size on every phone. Only widths stretch: content fills the screen minus the 20 px margins.
- The artwork scales with the width.
- A taller screen shows more of the list; the panel starts at the same height.
- Narrow phones shrink these parts only:

| Width | Changes |
| --- | --- |
| up to 375 | photo of the day F 58, A 60; dial 124; Timeline thread at x 30.5, text at x 49 |
| up to 345 | title 36 on Today, 32 on Projects, 30 on Spheres; photo 54; dial 114; sextant 134 × 76, halo 88; feeling stops 23; Timeline thread at x 25.5, text at x 42; bottom bar labels 13 |

- On a low screen the panel starts higher. Today, below 712 px: F 166, A 188, bottom bar 54. Below 640 px: Projects 92, Spheres 76, bottom bar 52.

## Complete screens

Screens measured element by element. A section is complete when it answers all of these for both themes: geometry, type, labels, colors, materials (light, grain, edges, shadows), every state including the empty one, taps, motion, Reduce Motion, narrow and wide phones. New screens are added here one by one; when a screen gets its section, its rows in [Other screens and sheets](#other-screens-and-sheets) are removed.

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
| Weekday and month initials | `#bcd0e4` | `#8b9cae` |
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
| `···` menu | `rgba(56,80,114,.97)`, `0 14 34 rgba(4,12,24,.50)`, top line `rgba(246,252,255,.16)` | `#1e3042`, frame `#f0d6a266`, `0 14 34 rgba(4,12,24,.60)` |

**Taps**

| Tap | Result |
| --- | --- |
| Past day or today | opens the day sheet |
| Future day, day outside the plan, year map | nothing |
| `‹` `›` | the previous or next month. The year map and its count follow the year of the month (owner, 24 Dec). `›` stops at the current month, `‹` at the month the habit began (owner, 24 Dec) |
| `···` | menu: `Edit habit` (opens the habit form), `Archive` with `keeps history`, `Delete` (menu geometry as in the task sheet; order and look: owner, 24 Dec) |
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
| `···` menu | 180 ms, from 96 % of its size at the button; fades in 140 ms (owner, 24 Dec) |
| Page itself | opens like every secondary screen; the year map and the calendar do not animate on opening (owner, 24 Dec) |
| Reduce Motion | everything changes at once |

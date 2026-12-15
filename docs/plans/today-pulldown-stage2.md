# Today: Summary Sheet, Stage 2 — a Fixed Header and a Separately Scrolling List

A task for heavy work. **Done**; see "How it was done" at the end. Stage 1 was the pull request "Day summary sheet on Today (stage 1)": the summary on real data and a sheet pulled by a **handle** under the day strip. This document is the plan for stage 2. The reference behavior is the "Variant 2" design prototype, specified in the project's design files (section 5.1 of the Variant 2 specification).

## What the result must be

1. The Today header (month, buttons, day strip) **does not move away** when the list scrolls.
2. Under the header is a glass panel (in theme D `[data-slot="panel"]`), holding the filter and the task list. **The list scrolls inside the panel**, not the whole page.
3. The sheet can be pulled by the handle (as now), **by the filter row**, and **by any place of the list when the list is scrolled to the very top**: pull down and the panel moves down, revealing the summary. Pulling up with the summary open closes it. Inertia, spring and rubber band already exist in `src/lib/day-summary.ts` (`rubber`, `settleTarget`, `springStep`).
4. The panel moves with `transform: translate3d(0, y, 0)`, not by height (stage 1 changes the wrapper's `height`, which repaints the entire list on every frame for a long list).

## Why it is hard — what depends on window scrolling

At present the whole page scrolls as the window (`window.scrollY`). If the list becomes its own scrollable block, the following are affected:

| Place | Current behavior | What to do |
| --- | --- | --- |
| `components/shell/pull-refresh.tsx` | fires at `window.scrollY === 0` anywhere | on Today, look at the list's `scrollTop`; **one gesture per finger**: downward from the top of the list is the sheet, pull-to-refresh only above the header (or only when the summary is already open and the pull continues). The gesture decision belongs to the owner; see "Questions" |
| `components/today/use-task-drag.ts` | long press 420 ms, auto-scroll at the edges through the window | auto-scroll uses the list's `scrollTop`; row coordinates are relative to the list (as `lift()` / `autoScroll()` in the prototype) |
| `components/shell/nav.tsx` `resetScroll` | navigating between sections scrolls the window to the top | on Today, reset the list's `scrollTop` |
| `components/today/calendar.tsx` | the month calendar slides in from the left over the screen, and the screen is `inert` | check that `inert` and the animation work with the new block; do not change the calendar |
| `components/ui/sheet.tsx` | task and habit sheets, page scroll lock | make sure the list does not scroll under a sheet (iOS lets the gesture "leak through") |
| iOS Safari | rubber band at the window edge, the address bar changes height | list: `overscroll-behavior: contain`, height based on `100dvh`; check in the home-screen PWA and in Safari |
| `day-strip.tsx`, `scroll-center.ts` | a horizontal strip with scroll-snap | do not touch; a horizontal swipe on the strip must not move the sheet (decide the gesture by the first 6 px: \|dy\| > \|dx\|) |
| Theme D (PR 361) | wrappers `[data-slot="sky"]` and `[data-slot="panel"]` | the sheet moves `panel`; keep the wrappers |
| e2e | many tests scroll the window (`scrollIntoViewIfNeeded`, `window.scrollTo`) | run all `today-*`, `calendar`, `day-logs`, `inbox`, `repeat*`, `timer`, `day-summary` and `shell` tests |

## Steps (each is its own commit, with checks after each)

1. **A shell without gestures.** In `index.tsx`: the header and the day strip form a fixed top; below is the panel `flex: 1; overflow-y: auto; overscroll-behavior: contain`. The column height is `100dvh` minus the bottom padding (`--app-pad-bottom` moves inside the list). Check that everything scrolls and nothing is clipped under the bottom bar and the timer pill.
2. **Scrolling where the window used to scroll.** `use-task-drag` (auto-scroll and coordinates), `resetScroll` on Today, `pull-refresh` (look at the list). Run e2e.
3. **The sheet moves the panel.** The summary lies under the panel (`position: absolute` under the header), and the panel uses `translate3d`. The handle stays (stage 1), and the filter is added as a second zone.
4. **A gesture from the list.** One `touchstart/move/end` handler on the panel decides by the first 6 px: vertically down with the list at the top is the sheet (`preventDefault`), otherwise ordinary scrolling. A long press (dragging a task) is cancelled if the finger moves more than 8 px before 420 ms. The reference is the handler `o.panel.addEventListener('touchstart' …)` in the prototype.
5. **Pull-to-refresh.** According to the owner's decision (below).
6. **Accessibility.** `prefers-reduced-motion` means no spring. The handle is a button with `aria-expanded`. With the summary open, the list does not lose focus.
7. **e2e.** New checks: the header stays after the list scrolls; pulling from the top of the list opens the summary and from the middle of the list simply scrolls; dragging a task with auto-scroll.

## Questions to the owner — answers of 2026-12-13

1. "Pull to refresh" on Today: **remove** (option "a"). The page refreshes only through an ordinary full reload; the summary data refreshes itself, and the gesture that opens the summary is not pull-to-refresh.
2. **Remember** an open summary between visits. If it becomes annoying, go back to "closed every time".

## How it was done (stage 2)

- **Shell.** `summary-pulldown.tsx` draws the summary under the panel and the panel itself: the handle, the filter, and the list `[data-slot="today-scroll"]` (`overflow-y: auto`, `overscroll-behavior: contain`). The Today screen is `100dvh`, the column does not scroll (`overflow-y: clip`), and the window has no rubber band (`overscroll-behavior-y: none` on `html`, only while Today is open). Room for the bottom bar and the timer pill is at the bottom of the list. Styles are in `summary.css`, theme D in `theme-d.css`.
- **The filter** stands above the list and does not scroll away: it can always be used to pull.
- **The sheet moves the panel** with `translate3d`. The summary lies under the panel and opens by the height of its clip (`summary-box`, `position: absolute`), so the list is not repainted. In themes A–C the panel is transparent, so the summary is visible only in the gap above the panel, not through it. The summary is no taller than the room above the bottom bar; if longer it scrolls inside (for a small screen).
- **The finger gesture** (`pullClaim` in `lib/day-summary.ts`) decides by the first 6 px. A sideways move is not ours. With the summary closed: down from the filter or from the very top of the list is the sheet; otherwise ordinary scrolling. With the summary open: any vertical gesture on the panel moves the sheet (up closes it). A `touchmove` with `preventDefault` is attached to the document only for the duration of such a gesture. The handle works as in stage 1 (pointer events, finger and mouse, keys ↓ ↑ Escape).
- **Dragging tasks** (`use-task-drag.ts`): at the top and bottom edges of the list (the bottom is where the bottom bar begins) the list keeps scrolling while the task stays under the finger (`edgeSpeed`). If the sheet already took the gesture, the long press does not fire.
- **Pull-to-refresh:** Today was removed from `PULL_VIEWS` (`_app.tsx`); other sections behave as before. When the summary opens, stale queries are refetched (`refetchQueries({ stale: true })`).
- **An open summary** is stored as `lifeapp.summaryOpen` on the device; on entering, the panel is already shifted, without animation. The first-run hint is not remembered and does not close an open summary.
- **`resetScroll`:** when navigating between sections, Today is mounted anew, so the list is already at the top (checked in `shell.webkit.test.ts`).
- **e2e:** `day-summary.webkit.test.ts` — the header stays; pulling from the top of the list and from the filter; scrolling from the middle; an upward gesture closes the summary; no pull-to-refresh; the summary is remembered after reload; auto-scroll while dragging. Synthetic touch events imitate the finger (WebKit without iOS does not offer `new Touch()`); they verify whose gesture it is, and real finger scrolling has to be checked on a phone.

**To check on an iPhone after merging:** the list's rubber band at the top does not fight the sheet; the home-screen PWA and Safari; the keyboard in task and habit sheets; a tap on the status bar no longer scrolls Today to the top (only a window does that, and the window does not scroll here).

## What not to do

- Do not change the database schema: stage 2 is only about the screen.
- Do not touch the diary.
- Do not break stage 1: the handle stays working at every step.

// Timeline of a day: one thread with what has happened above "Now" and what is open below it
// (docs/design-reference.md, Today). The order of the rows is made in lib/timeline.ts.
import { type RefObject, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type DayRowActions, EmptyDay } from "~/components/today/today-groups";
import { Ring } from "~/components/today/task-row";
import { showNow } from "~/components/today/use-list-place";
import { WeekDots } from "~/components/today/week-dots";
import { type Day, today } from "~/lib/dates";
import type { DayLog } from "~/lib/day-logs";
import { habitDone, type HabitMarkRecord, habitSlip } from "~/lib/habits";
import { buildTimeline, isYesNo, type TimelineRow } from "~/lib/timeline";
import {
  type BoardHabit,
  type BoardItem,
  type BoardProject,
  type BoardTask,
  cardDone,
  habitRecord,
  isBoardHabit,
} from "~/lib/today-board";
import { cn } from "~/lib/utils";

/** The time of day, moving on every minute while the day is today. */
function useMinute(live: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [live]);
  return now;
}

/** Where "Now" went when it is not in view: above the list or below it, under the bottom bar. */
function useNowOut(nowRef: RefObject<HTMLElement | null>, live: boolean) {
  const [out, setOut] = useState<null | "above" | "below">(null);
  useEffect(() => {
    const now = nowRef.current;
    const scroll = now?.closest('[data-slot="panel-scroll"]');
    if (!live || !now || !scroll) return;
    let watch: IntersectionObserver | null = null;
    const start = () => {
      watch?.disconnect();
      // A pulled panel hangs below the bar: only the part above the bar is in view
      const dock = document.querySelector('[data-slot="navdock"]')?.getBoundingClientRect();
      const under = dock ? Math.max(0, scroll.getBoundingClientRect().bottom - dock.top) : 0;
      watch = new IntersectionObserver(
        ([e]) => {
          if (!e) return;
          const top = e.rootBounds?.top ?? 0;
          setOut(
            e.intersectionRatio >= 0.95 ? null : e.boundingClientRect.top < top ? "above" : "below",
          );
        },
        { root: scroll, rootMargin: `1px 0px ${1 - Math.round(under)}px`, threshold: [0, 0.95, 1] },
      );
      watch.observe(now);
    };
    start();
    // The panel settled in its other place
    const panel = scroll.closest("[data-main]");
    const moved = new MutationObserver(start);
    if (panel) moved.observe(panel, { attributeFilter: ["data-moving", "data-pulled"] });
    return () => {
      watch?.disconnect();
      moved.disconnect();
      setOut(null);
    };
  }, [nowRef, live]);
  return out;
}

export function TodayTimeline({
  day,
  tasks,
  habits,
  habitMarks,
  projects,
  dayLogs,
  onOpenNote,
  ...on
}: DayRowActions & {
  day: Day;
  tasks: BoardTask[];
  habits: BoardHabit[];
  habitMarks: ReadonlyMap<string, HabitMarkRecord>;
  projects: Map<string, BoardProject>;
  dayLogs: readonly DayLog[];
  onOpenNote: (id: string) => void;
}) {
  const isToday = day === today();
  const nowMs = useMinute(isToday);
  const nowRef = useRef<HTMLDivElement>(null);
  const out = useNowOut(nowRef, isToday);
  // A row that was marked here stays where it stood until the day is opened again
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());

  const { rows, anytime } = buildTimeline({
    day,
    nowMs,
    tasks,
    habits,
    habitMarks,
    dayLogs,
    projects,
    kept,
  });

  const mark = (item: BoardItem) => {
    setKept((ids) => new Set(ids).add(item.id));
    if (!isBoardHabit(item)) on.onToggleDone(item);
    else if (isYesNo(item)) on.onHabitTap(item);
    else on.onHabitMark(item);
  };
  const open = (item: BoardItem) =>
    isBoardHabit(item) ? on.onOpenHabit(item) : on.onOpenTask(item);
  const dots = (item: BoardItem) =>
    isBoardHabit(item) ? <WeekDots habit={item} day={day} marks={habitMarks} /> : null;

  const limit = (item: BoardItem) => isBoardHabit(item) && item.dir === "quit";
  /** What a tap on the mark does, where it is not simply "done" */
  const markLabel = (item: BoardItem) => {
    if (!isBoardHabit(item)) return undefined;
    if (!isYesNo(item)) return "Enter the amount";
    if (!limit(item)) return undefined;
    return habitSlip(habitMarks, item.id, day) ? "Clear slip" : "Mark slip";
  };

  const openRow = (item: BoardItem) => {
    const done = isBoardHabit(item)
      ? !limit(item) && habitDone(habitRecord(item), day, habitMarks)
      : cardDone(item);
    return (
      <div key={item.id} data-slot="tl-open" data-id={item.id} className={cn(done && "done")}>
        <Ring done={done} label={markLabel(item)} onToggle={() => mark(item)} />
        <button type="button" data-slot="tt" onClick={() => open(item)}>
          <span>{name(item)}</span>
        </button>
        {dots(item)}
      </div>
    );
  };

  const row = (r: TimelineRow) => {
    if (r.kind === "open") return openRow(r.item);
    if (r.kind === "label")
      return (
        <h2 key={r.id} data-slot="tl-label">
          {r.text}
        </h2>
      );
    if (r.kind === "now")
      return (
        <div key="now" ref={nowRef} data-slot="tl-now">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 1.5Q12.9 11.1 22.5 12Q12.9 12.9 12 22.5Q11.1 12.9 1.5 12Q11.1 11.1 12 1.5Z" />
          </svg>
          <span>Now</span>
          <time>{r.time}</time>
        </div>
      );
    if (r.kind === "note")
      return (
        <button key={r.id} type="button" data-slot="tl-note" onClick={() => onOpenNote(r.id)}>
          <time>{r.time}</time>
          <span>{r.log.text}</span>
        </button>
      );
    return (
      <div key={r.id} data-slot="tl-done" data-id={r.id}>
        {r.time ? <time>{r.time}</time> : null}
        <button
          type="button"
          data-slot="tl-check"
          aria-label={markLabel(r.item) ?? "Clear mark"}
          onClick={() => mark(r.item)}
        >
          ✓
        </button>
        <button type="button" data-slot="tt" onClick={() => open(r.item)}>
          <span>{name(r.item)}</span>
        </button>
        {dots(r.item)}
      </div>
    );
  };

  if (!anytime.length && !rows.some((r) => r.kind !== "now")) return <EmptyDay />;
  const label = `${out === "above" ? "↑" : "↓"} Now · ${rows.find((r) => r.kind === "now")?.time}`;
  const screen =
    out && typeof document !== "undefined" && document.querySelector('[data-main="today"]');
  return (
    <div data-slot="timeline">
      {rows.length ? (
        <div data-slot="tl-thread" data-on={anytime.length ? "" : undefined}>
          {rows.map(row)}
        </div>
      ) : null}
      {anytime.length ? (
        <section data-slot="tl-any" aria-label="Any time">
          <h2 data-slot="tl-label">Any time</h2>
          {anytime.map(openRow)}
        </section>
      ) : null}
      {screen
        ? createPortal(
            <button
              type="button"
              data-slot="tl-now-pill"
              onClick={() => {
                const scroll = nowRef.current?.closest<HTMLElement>('[data-slot="panel-scroll"]');
                const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
                if (scroll) showNow(scroll, still ? "instant" : "smooth");
              }}
            >
              {label}
            </button>,
            screen,
          )
        : null}
    </div>
  );
}

const name = (item: BoardItem) => item.title.trim() || "Untitled";

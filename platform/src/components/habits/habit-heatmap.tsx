// Unified circular orb heat maps (#463): Week (7 tactile orbs + summary), Month (circular
// calendar grid with SVG progress rings), and Year (circular micro-orb dot-matrix).
// Tapping any scheduled past/today orb in Week or Month toggles or logs check-ins retroactively.
import { type CSSProperties, useLayoutEffect, useMemo, useRef } from "react";
import { Icon } from "~/components/icons/icon";
import { type Day, addDays, monthOf, weekday } from "~/lib/dates";
import { MONTHS, WEEKDAYS_SHORT, dayLabel } from "~/lib/format";
import {
  type HabitCell,
  type HabitMarkRecord,
  type HabitRecord,
  habitCellDone,
  habitCellMap,
  habitCount,
  habitOrbLight,
  habitWeekDays,
  habitWeekSummary,
  heatPercent,
  heatYearWeeks,
  monthDays,
} from "~/lib/habits";

type Marks = ReadonlyMap<string, HabitMarkRecord>;

const OFF: HabitCell = { state: "off", share: 0 };

// SVG ring geometry for partial progress on circular day orbs (r = 16 in 36×36 viewBox)
const RING_R = 16;
const RING_CIRC = 2 * Math.PI * RING_R;

/** Cell fill using habit color (--hc on map) scaled by --hf opacity. */
const fillStyle = (c: HabitCell): CSSProperties => ({ ["--hf" as string]: `${heatPercent(c)}%` });

const monthShort = (month: string) => MONTHS[Number(month.slice(5)) - 1]!.slice(0, 3).toLowerCase();

/** Circular day orb shared by Week and Month views (#463):
 * full completion = luminous orb, partial = SVG progress ring, off-schedule = quiet miniature dot. */
function DayOrb({
  slot,
  habit,
  day,
  cell,
  marks,
  todayDay,
  lightOrb,
  onTap,
}: {
  slot: "hw-cell" | "hm-cell";
  habit: HabitRecord;
  day: Day;
  cell: HabitCell;
  marks: Marks;
  todayDay: Day;
  lightOrb: boolean;
  onTap?: (day: Day) => void;
}) {
  const done = habitCellDone(cell);
  const partial = cell.state === "fill" && cell.share > 0 && cell.share < 1;
  const canTap = !!onTap && (cell.state === "fill" || cell.state === "slip");
  const dashOffset = partial ? RING_CIRC * (1 - cell.share) : RING_CIRC;

  return (
    <button
      type="button"
      data-slot={slot}
      data-day={day}
      data-state={cell.state}
      data-done={done || undefined}
      data-partial={partial || undefined}
      data-light-orb={done && lightOrb ? "" : undefined}
      data-today={day === todayDay || undefined}
      disabled={!canTap}
      aria-label={cellLabel(habit, day, cell, marks, todayDay)}
      style={fillStyle(cell)}
      onClick={() => onTap?.(day)}
    >
      {partial ? (
        <svg data-slot="orb-ring" viewBox="0 0 36 36" aria-hidden="true">
          <circle data-ring="track" cx="18" cy="18" r={RING_R} />
          <circle
            data-ring="arc"
            cx="18"
            cy="18"
            r={RING_R}
            strokeDasharray={RING_CIRC.toFixed(2)}
            strokeDashoffset={dashOffset.toFixed(2)}
            transform="rotate(-90 18 18)"
          />
        </svg>
      ) : null}
      {cell.state === "off" ? (
        <i data-slot="orb-off" aria-hidden="true" />
      ) : (
        <span data-slot="orb-num">{Number(day.slice(8))}</span>
      )}
    </button>
  );
}

/** Week view (#463): 7 tactile circular day orbs (Mon–Sun) plus a compact summary/average line. */
export function HeatWeek({
  habit,
  marks,
  todayDay,
  onTap,
}: {
  habit: HabitRecord;
  marks: Marks;
  todayDay: Day;
  onTap?: (day: Day) => void;
}) {
  const days = useMemo(() => habitWeekDays(todayDay), [todayDay]);
  const cells = useMemo(
    () => habitCellMap(habit, days, marks, todayDay),
    [habit, days, marks, todayDay],
  );
  const summary = useMemo(() => habitWeekSummary(habit, marks, todayDay), [habit, marks, todayDay]);
  const lightOrb = habitOrbLight(habit.color);

  return (
    <div data-slot="hweek-map" role="region" aria-label="Marks for the week">
      <div data-slot="hw-grid">
        {days.map((d, i) => {
          const c = cells.get(d) ?? OFF;
          return (
            <div key={d} data-slot="hw-col">
              <span data-slot="hw-wd" aria-hidden="true">
                {WEEKDAYS_SHORT[i]![0]}
              </span>
              <DayOrb
                slot="hw-cell"
                habit={habit}
                day={d}
                cell={c}
                marks={marks}
                todayDay={todayDay}
                lightOrb={lightOrb}
                onTap={onTap}
              />
            </div>
          );
        })}
      </div>
      <p data-slot="hw-summary">{summary}</p>
    </div>
  );
}

/** Year view (#463): circular micro-orb dot-matrix (53 Monday-first weeks × 7 days). */
export function HeatYear({
  habit,
  marks,
  todayDay,
}: {
  habit: HabitRecord;
  marks: Marks;
  todayDay: Day;
}) {
  const weeks = useMemo(() => heatYearWeeks(todayDay), [todayDay]);
  const cells = useMemo(() => {
    const days = weeks.flatMap((w) => Array.from({ length: 7 }, (_, i) => addDays(w, i)));
    return habitCellMap(habit, days, marks, todayDay);
  }, [habit, weeks, marks, todayDay]);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Open scrolled to today's week on the right
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  return (
    <div data-slot="hyear">
      <div data-slot="hy-wd" aria-hidden="true">
        {WEEKDAYS_SHORT.map((n, i) => (
          <span key={n}>{i % 2 === 0 && i < 6 ? n[0] : ""}</span>
        ))}
      </div>
      <div ref={scrollRef} data-slot="hy-scroll" role="img" aria-label="Marks for the year">
        <div data-slot="hy-months" aria-hidden="true">
          {weeks.map((w, i) => {
            const end = addDays(w, 6);
            const label =
              i === 0 ? monthOf(end) : monthOf(end) !== monthOf(w) ? monthOf(end) : null;
            return <span key={w}>{label ? monthShort(label) : ""}</span>;
          })}
        </div>
        <div data-slot="hy-grid">
          {weeks.flatMap((w) =>
            Array.from({ length: 7 }, (_, i) => {
              const d = addDays(w, i);
              if (d > todayDay) return <span key={d} data-slot="hy-cell" data-state="none" />;
              const c = cells.get(d) ?? OFF;
              return (
                <span
                  key={d}
                  data-slot="hy-cell"
                  data-day={d}
                  data-state={c.state}
                  data-done={habitCellDone(c) || undefined}
                  data-today={d === todayDay || undefined}
                  style={fillStyle(c)}
                />
              );
            }),
          )}
        </div>
      </div>
    </div>
  );
}

/** Month carousel (#463): circular calendar orbs directly on the glass panel, opening on current month. */
export function HeatMonths({
  habit,
  marks,
  months,
  todayDay,
  onTap,
}: {
  habit: HabitRecord;
  marks: Marks;
  months: string[];
  todayDay: Day;
  /** Tap on today or a scheduled past day. */
  onTap?: (day: Day) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const cells = useMemo(
    () => habitCellMap(habit, months.flatMap(monthDays), marks, todayDay),
    [habit, months, marks, todayDay],
  );
  const lightOrb = habitOrbLight(habit.color);
  // Initialize scroll offset to current month on mount only, then let user swipe freely
  const openAt = useRef(Math.max(0, months.indexOf(monthOf(todayDay))));
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.clientWidth * openAt.current;
  }, []);

  const flip = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" });
  };

  return (
    <div data-slot="hmonths">
      <div ref={scrollRef} data-slot="hm-scroll">
        {months.map((m, i) => {
          const days = monthDays(m);
          const lead = weekday(days[0]!);
          return (
            <section key={m} data-slot="hm-month" data-month={m} aria-label={monthTitle(m)}>
              <div data-slot="hm-head">
                <button
                  type="button"
                  data-slot="hm-nav"
                  aria-label="Previous month"
                  disabled={i === 0}
                  onClick={() => flip(-1)}
                >
                  <Icon name="back" size={16} stroke={2} />
                </button>
                <h3>{monthTitle(m)}</h3>
                <button
                  type="button"
                  data-slot="hm-nav"
                  aria-label="Next month"
                  disabled={i === months.length - 1}
                  onClick={() => flip(1)}
                >
                  <Icon name="back" size={16} stroke={2} className="rotate-180" />
                </button>
              </div>
              <div data-slot="hm-wd" aria-hidden="true">
                {WEEKDAYS_SHORT.map((n) => (
                  <span key={n}>{n[0]}</span>
                ))}
              </div>
              <div data-slot="hm-grid">
                {Array.from({ length: lead }, (_, k) => (
                  <span key={`lead-${k}`} aria-hidden="true" />
                ))}
                {days.map((d) => {
                  const c = cells.get(d) ?? OFF;
                  return (
                    <DayOrb
                      key={d}
                      slot="hm-cell"
                      habit={habit}
                      day={d}
                      cell={c}
                      marks={marks}
                      todayDay={todayDay}
                      lightOrb={lightOrb}
                      onTap={onTap}
                    />
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function monthTitle(month: string) {
  return `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
}

function cellLabel(h: HabitRecord, d: Day, c: HabitCell, marks: Marks, todayDay: Day) {
  const date = dayLabel(d, todayDay);
  if (c.state === "off") return `${date}: not scheduled`;
  if (c.state === "future") return date;
  return `${date}: ${habitCount(h, d, marks)}`;
}

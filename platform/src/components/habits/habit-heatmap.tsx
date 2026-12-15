// Habit heat map (11.4): GitHub-style year grid (53 weeks × 7 days) and swipeable month cards;
// tapping a cell in the month grid toggles or logs check-ins retroactively.
import { useLayoutEffect, useMemo, useRef } from "react";
import { Icon } from "~/components/icons/icon";
import { Card } from "~/components/ui/card";
import { Round } from "~/components/ui/button";
import { type Day, addDays, monthOf, weekday } from "~/lib/dates";
import { MONTHS, WEEKDAYS_SHORT, dayLabel } from "~/lib/format";
import {
  type HabitCell,
  type HabitMarkRecord,
  type HabitRecord,
  habitCellDone,
  habitCellMap,
  habitCount,
  heatPercent,
  heatYearWeeks,
  monthDays,
} from "~/lib/habits";

type Marks = ReadonlyMap<string, HabitMarkRecord>;

const OFF: HabitCell = { state: "off", share: 0 };

/** Cell fill using habit color (--hc on map) scaled by --hf opacity. */
const fillStyle = (c: HabitCell) => ({ ["--hf" as string]: `${heatPercent(c)}%` });

const monthShort = (month: string) => MONTHS[Number(month.slice(5)) - 1]!.slice(0, 3).toLowerCase();

/** Year grid: columns are Monday-first weeks ending with current week; future days omitted. */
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

  // Matching GitHub: open scrolled to today's week on the right
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  return (
    <Card data-slot="hyear" className="px-sp-7 py-sp-6">
      <div data-slot="hy-wd" aria-hidden="true">
        {WEEKDAYS_SHORT.map((n, i) => (
          <span key={n}>{i % 2 === 0 && i < 6 ? n : ""}</span>
        ))}
      </div>
      <div ref={scrollRef} data-slot="hy-scroll" role="img" aria-label="Отметки за год">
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
    </Card>
  );
}

/** Month carousel: one slide per month using scroll-snap, opening on current month. */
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
    <Card data-slot="hmonths" className="overflow-hidden p-0">
      <div ref={scrollRef} data-slot="hm-scroll">
        {months.map((m, i) => {
          const days = monthDays(m);
          const lead = weekday(days[0]!);
          return (
            <section key={m} data-slot="hm-month" data-month={m} aria-label={monthTitle(m)}>
              <div data-slot="hm-head">
                <Round
                  size="m"
                  aria-label="Предыдущий месяц"
                  disabled={i === 0}
                  onClick={() => flip(-1)}
                >
                  <Icon name="back" size={18} stroke={2} />
                </Round>
                <h3>{monthTitle(m)}</h3>
                <Round
                  size="m"
                  aria-label="Следующий месяц"
                  disabled={i === months.length - 1}
                  onClick={() => flip(1)}
                >
                  <Icon name="back" size={18} stroke={2} className="rotate-180" />
                </Round>
              </div>
              <div data-slot="hm-wd" aria-hidden="true">
                {WEEKDAYS_SHORT.map((n) => (
                  <span key={n}>{n}</span>
                ))}
              </div>
              <div data-slot="hm-grid">
                {Array.from({ length: lead }, (_, k) => (
                  <span key={`lead-${k}`} aria-hidden="true" />
                ))}
                {days.map((d) => {
                  const c = cells.get(d) ?? OFF;
                  const canTap = !!onTap && (c.state === "fill" || c.state === "slip");
                  return (
                    <button
                      key={d}
                      type="button"
                      data-slot="hm-cell"
                      data-day={d}
                      data-state={c.state}
                      data-done={habitCellDone(c) || undefined}
                      data-today={d === todayDay || undefined}
                      disabled={!canTap}
                      aria-label={cellLabel(habit, d, c, marks, todayDay)}
                      style={fillStyle(c)}
                      onClick={() => onTap?.(d)}
                    >
                      {Number(d.slice(8))}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </Card>
  );
}

function monthTitle(month: string) {
  return `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
}

function cellLabel(h: HabitRecord, d: Day, c: HabitCell, marks: Marks, todayDay: Day) {
  const date = dayLabel(d, todayDay);
  if (c.state === "off") return `${date}: не по расписанию`;
  if (c.state === "future") return date;
  return `${date}: ${habitCount(h, d, marks)}`;
}

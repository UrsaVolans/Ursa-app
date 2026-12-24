// Activity of a sphere: on how many days of a week, month or year it was alive, and which habits
// were kept. Target: docs/design-reference.md, "Activity of a sphere". Days and limits:
// lib/sphere-activity.ts; look: styles/sphere-screen.css.
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Notice } from "~/components/ui/notice";
import type { Row } from "~/data/collections";
import { firstTimedDayQuery, timeRangeQuery, useBalanceData } from "~/data/sphere-activity";
import { useCloud, useCollection } from "~/data/use-data";
import { taskSpheresQuery } from "~/data/use-today-board";
import { type Day, isDay, today, weekday } from "~/lib/dates";
import { dayFull, MONTHS, plural, WEEKDAYS_SHORT } from "~/lib/format";
import { wantDay } from "~/lib/show-today";
import {
  ACTIVITY_PERIODS,
  type ActivityDay,
  activityLabel,
  type ActivityPeriod,
  activityRange,
  firstActiveDay,
  habitCheckIns,
  passedText,
  shiftActivity,
  sphereActivity,
} from "~/lib/sphere-activity";

const PERIOD_KEY = "ursa-sphere-period";
const storedPeriod = (): ActivityPeriod => {
  const v = typeof window === "undefined" ? null : window.localStorage.getItem(PERIOD_KEY);
  return v === "month" || v === "year" ? v : "week";
};

export function SphereActivity({
  sphere,
  anchor: kept,
  onAnchor,
}: {
  sphere: Row<"spheres">;
  /** A day of the period on the screen; null: the current one */
  anchor: string | null;
  onAnchor: (anchor: Day | null) => void;
}) {
  const navigate = useNavigate();
  const nowDay = today();
  const [period, setPeriod] = useState(storedPeriod);
  /** The side the next map comes from; 0 while nothing was stepped */
  const [step, setStep] = useState<-1 | 0 | 1>(0);
  const anchor = kept && isDay(kept) ? kept : nowDay;
  const range = activityRange(period, anchor);

  const data = useBalanceData(range.from, range.to);
  const timeQ = useQuery(timeRangeQuery(range.from, range.to));
  const firstQ = useQuery(firstTimedDayQuery(sphere.id));
  const linksQ = useQuery(taskSpheresQuery);
  const habits = useCollection("habits").data ?? [];
  const cloud = useCloud(["tasks", "habits", "habitMarks", "spheres"]);
  const failed =
    !cloud.ok || [timeQ, firstQ, linksQ].some((q) => q.isError && q.data === undefined);
  const ready =
    cloud.ok && timeQ.data !== undefined && linksQ.data !== undefined && !timeQ.isPlaceholderData;

  const view = ready
    ? {
        period,
        ...sphereActivity(sphere.id, range, data),
        habits: habitCheckIns(sphere.id, range, habits, data.habitMarks, nowDay),
      }
    : null;
  // The previous map stays while the minutes of another period are on their way
  const [last, setLast] = useState(view);
  const seen = view && `${view.period}:${view.from}:${view.active}:${view.passed}`;
  if (view && seen !== (last && `${last.period}:${last.from}:${last.active}:${last.passed}`))
    setLast(view);
  const shown = view ?? last;

  const first = firstActiveDay(sphere.id, data, firstQ.data ?? null);
  const canBack = !!first && first < range.from;
  const canNext = range.to < nowDay;

  const choose = (next: ActivityPeriod, day: Day | null = null) => {
    window.localStorage.setItem(PERIOD_KEY, next);
    setStep(0);
    setPeriod(next);
    onAnchor(day);
  };
  const go = (delta: -1 | 1) => {
    setStep(delta);
    onAnchor(shiftActivity(period, anchor, delta).from);
  };
  const openDay = (day: Day) => {
    if (day > nowDay) return;
    wantDay(day);
    void navigate({ to: "/" });
  };

  if (failed)
    return (
      <Notice
        icon="statusCancelled"
        title="Activity did not load"
        action={{
          label: "Try again",
          run: () => {
            if (!cloud.ok) cloud.retry();
            for (const q of [timeQ, firstQ, linksQ]) if (q.isError) void q.refetch();
          },
        }}
      />
    );

  return (
    <div data-slot="act" data-tint="" style={{ "--habit-raw": sphere.color } as CSSProperties}>
      <div data-slot="act-line">
        <div data-slot="years" data-quiet="" role="group" aria-label="Period">
          {ACTIVITY_PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              aria-pressed={p.value === period}
              onClick={() => p.value !== period && choose(p.value)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div data-slot="act-arrows">
          <button
            type="button"
            aria-label="Previous period"
            disabled={!canBack}
            onClick={() => go(-1)}
          >
            <Icon name="back" size={20} />
          </button>
          <button type="button" aria-label="Next period" disabled={!canNext} onClick={() => go(1)}>
            <Icon name="back" size={20} />
          </button>
        </div>
      </div>

      {shown ? (
        <>
          <p data-slot="act-label">{activityLabel(shown.period, shown, nowDay)}</p>
          {shown.active ? (
            <p data-slot="act-number">
              <b>{shown.active}</b> <span>{passedText(shown.passed)}</span>
            </p>
          ) : (
            <p data-slot="act-none">No days logged</p>
          )}
          <div
            key={`${shown.period}:${shown.from}`}
            data-slot="act-map"
            data-step={step === 0 ? undefined : step < 0 ? "back" : "next"}
          >
            {shown.period === "year" ? (
              <Year days={shown.days} nowDay={nowDay} onMonth={(day) => choose("month", day)} />
            ) : (
              <Grid days={shown.days} period={shown.period} nowDay={nowDay} onDay={openDay} />
            )}
          </div>
          {first === null && firstQ.data !== undefined ? (
            <p data-slot="act-hint">
              A day counts when you finish a task, mark a habit or log 15 minutes in this sphere.
            </p>
          ) : null}
          {shown.habits.length ? (
            <div data-slot="act-habits">
              <h2 data-slot="pj-label">Habit check-ins</h2>
              {shown.habits.map(({ habit, days }) => (
                <div key={habit.id}>
                  <span>{habit.title.trim() || "Untitled"}</span>
                  <span>
                    {days} {plural(days, ["day", "days", "days"])}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

const Initials = () => (
  <div data-slot="act-initials" aria-hidden="true">
    {WEEKDAYS_SHORT.map((d) => (
      <span key={d}>{d[0]}</span>
    ))}
  </div>
);

const stateOf = (d: ActivityDay) => (d.active ? "on" : d.future ? "ahead" : "off");

/** A week or a month: circles under the initials, Monday first. */
function Grid({
  days,
  period,
  nowDay,
  onDay,
}: {
  days: ActivityDay[];
  period: "week" | "month";
  nowDay: Day;
  onDay: (day: Day) => void;
}) {
  return (
    <div data-slot={period === "week" ? "act-week" : "act-month"}>
      <Initials />
      <div data-slot="act-days">
        {days.map((d, i) => (
          <button
            key={d.day}
            type="button"
            data-day={d.day}
            data-state={stateOf(d)}
            data-today={d.day === nowDay ? "" : undefined}
            aria-label={`${dayFull(d.day)}${d.active ? ", active" : ""}`}
            aria-disabled={d.future}
            style={i === 0 ? { gridColumnStart: weekday(d.day) + 1 } : undefined}
            onClick={() => onDay(d.day)}
          >
            <i>{Number(d.day.slice(8))}</i>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Twelve small months; a tap on one that has begun opens it. */
function Year({
  days,
  nowDay,
  onMonth,
}: {
  days: ActivityDay[];
  nowDay: Day;
  onMonth: (day: Day) => void;
}) {
  const year = days[0]!.day.slice(0, 4);
  return (
    <div data-slot="act-year">
      {MONTHS.map((name, m) => {
        const month = `${year}-${String(m + 1).padStart(2, "0")}`;
        const own = days.filter((d) => d.day.startsWith(month));
        const active = own.filter((d) => d.active).length;
        const state =
          month === nowDay.slice(0, 7) ? "now" : month > nowDay.slice(0, 7) ? "ahead" : "past";
        return (
          <button
            key={month}
            type="button"
            data-month={month}
            data-state={state}
            aria-label={`${name}: ${active} active ${plural(active, ["day", "days", "days"])}`}
            aria-disabled={state === "ahead"}
            onClick={() => state !== "ahead" && onMonth(`${month}-01`)}
          >
            <span>
              <b>{name.slice(0, 3)}</b>
              {state === "ahead" ? null : <em>{active}</em>}
            </span>
            <span data-slot="act-dots">
              {own.map((d, i) => (
                <i
                  key={d.day}
                  data-state={stateOf(d)}
                  data-today={d.day === nowDay ? "" : undefined}
                  style={i === 0 ? { gridColumnStart: weekday(d.day) + 1 } : undefined}
                />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

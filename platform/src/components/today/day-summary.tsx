// Day summary inside the Today sheet: Tasks and Habits, week pulse, and time by sphere.
// Structured tiles or a calm editorial card, chosen per device (lib/variants.ts, #465).
// Streak and the week come from lib/day-summary.ts. Sphere time is hours and minutes.
import { useMemo } from "react";
import { Icon } from "~/components/icons/icon";
import { useVariant } from "~/components/settings/use-variant";
import { useBalanceData } from "~/data/sphere-activity";
import { useDayPhotoId, useDayPhotoSrc } from "~/data/use-day-photos";
import { addDays, type Day, today, weekStart } from "~/lib/dates";
import { activeDays, summaryStreak, weekDone } from "~/lib/day-summary";
import { dayLabelShort, fmtMin, WEEKDAYS_SHORT } from "~/lib/format";
import {
  type BoardHabit,
  type BoardProject,
  type BoardSphere,
  type BoardTask,
  cardDone,
  dayTotal,
  itemDoneForCount,
  tasksForDay,
} from "~/lib/today-board";
import type { HabitMarkRecord } from "~/lib/habits";

const R = 20;
const C = 2 * Math.PI * R;
const INNER = 13;
const CI = 2 * Math.PI * INNER;

function Ring({ done, total }: { done: number; total: number }) {
  const f = total ? done / total : 0;
  return (
    <svg data-slot="sum-ring" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r={R} />
      {done ? (
        <circle cx="24" cy="24" r={R} strokeDasharray={`${(C * f).toFixed(1)} ${C.toFixed(1)}`} />
      ) : null}
    </svg>
  );
}

function DualRing({ tasks, habits }: { tasks: number; habits: number }) {
  const outer = tasks ? (C * tasks).toFixed(1) : "";
  const inner = habits ? (CI * habits).toFixed(1) : "";
  return (
    <svg data-slot="sum-dual" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r={R} />
      {outer ? (
        <circle data-on="" cx="24" cy="24" r={R} strokeDasharray={`${outer} ${C.toFixed(1)}`} />
      ) : null}
      <circle cx="24" cy="24" r={INNER} />
      {inner ? (
        <circle
          data-on=""
          cx="24"
          cy="24"
          r={INNER}
          strokeDasharray={`${inner} ${CI.toFixed(1)}`}
        />
      ) : null}
    </svg>
  );
}

function WeekOrbs({
  week,
  day,
  quiet,
}: {
  week: { day: Day; count: number }[];
  day: Day;
  quiet?: boolean;
}) {
  return (
    <div
      data-slot="sum-orbs"
      data-quiet={quiet ? "" : undefined}
      role="img"
      aria-label={week.map((w, i) => `${WEEKDAYS_SHORT[i]} ${w.count}`).join(", ")}
    >
      {week.map((w, i) => (
        <span
          key={w.day}
          data-on={w.count > 0 ? "" : undefined}
          data-sel={w.day === day ? "" : undefined}
        >
          <i aria-hidden="true" />
          <small>{WEEKDAYS_SHORT[i]}</small>
        </span>
      ))}
    </div>
  );
}

export function DaySummary({
  day,
  tasks,
  habits,
  marks,
  projects,
  spheres,
  onOpenPhoto,
}: {
  day: Day;
  tasks: BoardTask[];
  habits: BoardHabit[];
  marks: ReadonlyMap<string, HabitMarkRecord>;
  projects: Map<string, BoardProject>;
  spheres: BoardSphere[];
  onOpenPhoto?: () => void;
}) {
  const [layout] = useVariant("dashboard");
  const nowDay = today();
  const data = useBalanceData(weekStart(day), addDays(weekStart(day), 6));
  const photoId = useDayPhotoId(day);
  const photoSrc = useDayPhotoSrc(photoId);

  const dayTasks = tasksForDay(tasks, projects, day);
  const tDone = dayTasks.filter((t) => cardDone(t)).length;
  const hDone = habits.filter((h) => itemDoneForCount(h, day, marks)).length;
  const taskFrac = dayTasks.length ? tDone / dayTasks.length : 0;
  const habitFrac = habits.length ? hDone / habits.length : 0;

  const { streak, week, spent } = useMemo(() => {
    const active = activeDays(data.tasks, data.habits, data.habitMarks);
    const total = dayTotal(day, data.timeEntries, tasks, spheres, projects);
    const other = total.orphans.reduce((sum, o) => sum + o.minutes, 0);
    const parts = [
      ...total.bySphere.map((s) => ({
        id: s.id,
        label: s.title,
        minutes: s.minutes,
        color: s.color,
      })),
      ...(other > 0 ? [{ id: "other", label: "Other", minutes: other, color: "var(--ink3)" }] : []),
    ];
    return {
      streak: summaryStreak(active, day, nowDay),
      week: weekDone(day, data.tasks, data.habits, data.habitMarks),
      spent: { parts, total: parts.reduce((sum, p) => sum + p.minutes, 0) },
    };
  }, [data, day, nowDay, tasks, spheres, projects]);

  const calm = layout === "calm";
  const streakLine = `${streak.current} · record ${streak.best}`;

  return (
    <section data-slot="day-summary" data-layout={layout} aria-label="Day summary">
      <div data-slot="sum-head">
        <h2>DAY SUMMARY</h2>
        <small>{dayLabelShort(day)}</small>
      </div>
      {calm ? (
        <>
          <div data-slot="sum-tile" data-k="calm" className="wide">
            <div data-slot="sum-calm">
              <div data-slot="sum-calm-copy">
                <b data-slot="sum-calm-time">{fmtMin(spent.total)}</b>
                <span>
                  {tDone} of {dayTasks.length} tasks · {hDone} of {habits.length} habits
                </span>
              </div>
              <DualRing tasks={taskFrac} habits={habitFrac} />
            </div>
            <TimeRibbon parts={spent.parts} />
          </div>
          <div data-slot="sum-tile" data-k="week" className="wide">
            <h3>Week</h3>
            <WeekOrbs week={week} day={day} quiet />
            <span>{streakLine}</span>
          </div>
        </>
      ) : (
        <div data-slot="sum-grid">
          <div data-slot="sum-tile" data-k="tasks">
            <h3>Tasks</h3>
            <div data-slot="sum-kpi">
              <Ring done={tDone} total={dayTasks.length} />
              <div>
                <b>
                  {tDone}
                  <small> of {dayTasks.length}</small>
                </b>
                <span>{dayTasks.length - tDone} left</span>
              </div>
            </div>
          </div>
          <div data-slot="sum-tile" data-k="habits">
            <h3>Habits</h3>
            <div data-slot="sum-kpi">
              <Ring done={hDone} total={habits.length} />
              <div>
                <b>
                  {hDone}
                  <small> of {habits.length}</small>
                </b>
                <span>{streak.current}-day streak</span>
              </div>
            </div>
          </div>
          <div data-slot="sum-tile" data-k="week" className="wide">
            <h3>Week pulse</h3>
            <WeekOrbs week={week} day={day} />
            <span>{streakLine}</span>
          </div>
          <div data-slot="sum-tile" data-k="time" className="wide">
            <h3>Time spent today</h3>
            <TimeBar parts={spent.parts} />
          </div>
        </div>
      )}
      <PhotoSlot photoId={photoId} photoSrc={photoSrc} onOpenPhoto={onOpenPhoto} />
    </section>
  );
}

type SpendPart = { id: string; label: string; minutes: number; color: string };

function TimeBar({ parts }: { parts: SpendPart[] }) {
  if (!parts.length) return <span>No time logged yet</span>;
  return (
    <>
      <div data-slot="sum-stack" aria-hidden="true">
        {parts.map((s) => (
          <i key={s.id} style={{ flex: s.minutes, background: s.color }} />
        ))}
      </div>
      <div data-slot="sum-legend">
        {parts.map((s) => (
          <span key={s.id}>
            <i style={{ background: s.color }} />
            {s.label} <b>{fmtMin(s.minutes)}</b>
          </span>
        ))}
      </div>
    </>
  );
}

function TimeRibbon({ parts }: { parts: SpendPart[] }) {
  if (!parts.length) return <span>No time logged yet</span>;
  return (
    <div data-slot="sum-ribbon" aria-hidden="true">
      {parts.map((s) => (
        <i key={s.id} style={{ flex: s.minutes, background: s.color }} />
      ))}
    </div>
  );
}

function PhotoSlot({
  photoId,
  photoSrc,
  onOpenPhoto,
}: {
  photoId: string | null;
  photoSrc: string | null;
  onOpenPhoto?: () => void;
}) {
  return (
    <button
      type="button"
      data-slot="sum-tile"
      data-k="photo"
      className="wide"
      onClick={onOpenPhoto}
    >
      <span data-slot="sum-photo-thumb" aria-hidden="true">
        {photoSrc ? <img src={photoSrc} alt="" /> : <Icon name="camera" size={20} stroke={1.8} />}
      </span>
      <div data-slot="sum-photo-copy">
        <strong>Photo of the day</strong>
        <small>{photoId ? "Tap to view or replace" : "Tap to attach a photo"}</small>
      </div>
      <Icon
        name={photoId ? "chevronDown" : "plus"}
        size={18}
        className={photoId ? "-rotate-90 text-ink3" : "text-ink2"}
      />
    </button>
  );
}

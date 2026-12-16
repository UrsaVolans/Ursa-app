// Day summary inside the Today sheet (Variant 2): Tasks and Habits rings, streak, week count,
// and daily sphere balance. Computed from live records: counts match day parts, streak and week
// come from lib/day-summary.ts, sphere shares come from balanceShares (lib/balance.ts).
import { useMemo } from "react";
import { Icon } from "~/components/icons/icon";
import { useBalanceData } from "~/data/sphere-activity";
import { useDayPhotoId, useDayPhotoSrc } from "~/data/use-day-photos";
import { balanceShares, NO_SPHERE } from "~/lib/balance";
import { addDays, type Day, today, weekStart } from "~/lib/dates";
import { activeDays, summaryStreak, weekDone } from "~/lib/day-summary";
import { dayLabelShort, plural, WEEKDAYS_SHORT } from "~/lib/format";
import {
  type BoardHabit,
  type BoardProject,
  type BoardSphere,
  type BoardTask,
  cardDone,
  itemDoneForCount,
  tasksForDay,
} from "~/lib/today-board";
import type { HabitMarkRecord } from "~/lib/habits";

const R = 20;
const C = 2 * Math.PI * R;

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
  const nowDay = today();
  const data = useBalanceData(weekStart(day), addDays(weekStart(day), 6));
  const photoId = useDayPhotoId(day);
  const photoSrc = useDayPhotoSrc(photoId);

  const dayTasks = tasksForDay(tasks, projects, day);
  const tDone = dayTasks.filter((t) => cardDone(t)).length;
  const hDone = habits.filter((h) => itemDoneForCount(h, day, marks)).length;

  const { streak, week, shares } = useMemo(() => {
    const active = activeDays(data.tasks, data.habits, data.habitMarks);
    return {
      streak: summaryStreak(active, day, nowDay),
      week: weekDone(day, data.tasks, data.habits, data.habitMarks),
      shares: balanceShares(day, day, data).filter((s) => s.share > 0),
    };
  }, [data, day, nowDay]);

  const wmax = Math.max(1, ...week.map((w) => w.count));
  const sphere = (id: string) => spheres.find((s) => s.id === id);
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(day, i - 6));

  return (
    <section data-slot="day-summary" aria-label="Day summary">
      <div data-slot="sum-head">
        <h2>DAY SUMMARY</h2>
        <small>{dayLabelShort(day)}</small>
      </div>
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
              <span>for the day</span>
            </div>
          </div>
        </div>
        <div data-slot="sum-tile" data-k="streak">
          <h3>Streak</h3>
          <b>
            {streak.current}
            <small> {plural(streak.current, ["day", "days", "days"])}</small>
          </b>
          <div data-slot="sum-dots" aria-hidden="true">
            {last7.map((d) => (
              <i
                key={d}
                className={streak.current && d > addDays(day, -streak.current) ? "on" : ""}
              />
            ))}
          </div>
          <span>record — {streak.best}</span>
        </div>
        <div data-slot="sum-tile" data-k="week">
          <h3>Done this week</h3>
          <div
            data-slot="sum-bars"
            role="img"
            aria-label={week.map((w, i) => `${WEEKDAYS_SHORT[i]} ${w.count}`).join(", ")}
          >
            {week.map((w) => (
              <i
                key={w.day}
                className={w.day === day ? "on" : ""}
                style={{ height: `${(w.count / wmax) * 100}%` }}
              />
            ))}
          </div>
          <div data-slot="sum-wd" aria-hidden="true">
            {WEEKDAYS_SHORT.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
        </div>
        <div data-slot="sum-tile" data-k="balance" className="wide">
          <h3>Sphere balance for the day</h3>
          {shares.length ? (
            <>
              <div data-slot="sum-stack" aria-hidden="true">
                {shares.map((s) => (
                  <i
                    key={s.id}
                    style={{ flex: s.share, background: sphere(s.id)?.color ?? "var(--line)" }}
                  />
                ))}
              </div>
              <div data-slot="sum-legend">
                {shares.map((s) => (
                  <span key={s.id}>
                    <i style={{ background: sphere(s.id)?.color ?? "var(--line)" }} />
                    {s.id === NO_SPHERE ? "No sphere" : (sphere(s.id)?.title ?? "Sphere")}{" "}
                    <b>{s.share}%</b>
                  </span>
                ))}
              </div>
            </>
          ) : (
            <span>Nothing done yet — shares appear with the first task</span>
          )}
        </div>
        <button
          type="button"
          data-slot="sum-tile"
          data-k="photo"
          className="wide"
          onClick={onOpenPhoto}
        >
          <span data-slot="sum-photo-thumb" aria-hidden="true">
            {photoSrc ? (
              <img src={photoSrc} alt="" />
            ) : (
              <Icon name="camera" size={20} stroke={1.8} />
            )}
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
      </div>
    </section>
  );
}

// Day summary inside the Today sheet (Variant 2): Tasks and Habits rings, streak, week count,
// and daily sphere balance. Computed from live records: counts match day parts, streak and week
// come from lib/day-summary.ts, sphere shares come from balanceShares (lib/balance.ts).
import { useMemo } from "react";
import { useBalanceData } from "~/data/sphere-activity";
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
}: {
  day: Day;
  tasks: BoardTask[];
  habits: BoardHabit[];
  marks: ReadonlyMap<string, HabitMarkRecord>;
  projects: Map<string, BoardProject>;
  spheres: BoardSphere[];
}) {
  const nowDay = today();
  const data = useBalanceData(weekStart(day), addDays(weekStart(day), 6));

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
    <section data-slot="day-summary" aria-label="Сводка дня">
      <div data-slot="sum-head">
        <h2>СВОДКА ДНЯ</h2>
        <small>{dayLabelShort(day)}</small>
      </div>
      <div data-slot="sum-grid">
        <div data-slot="sum-tile" data-k="tasks">
          <h3>Дела</h3>
          <div data-slot="sum-kpi">
            <Ring done={tDone} total={dayTasks.length} />
            <div>
              <b>
                {tDone}
                <small> из {dayTasks.length}</small>
              </b>
              <span>осталось {dayTasks.length - tDone}</span>
            </div>
          </div>
        </div>
        <div data-slot="sum-tile" data-k="habits">
          <h3>Привычки</h3>
          <div data-slot="sum-kpi">
            <Ring done={hDone} total={habits.length} />
            <div>
              <b>
                {hDone}
                <small> из {habits.length}</small>
              </b>
              <span>за день</span>
            </div>
          </div>
        </div>
        <div data-slot="sum-tile" data-k="streak">
          <h3>Серия</h3>
          <b>
            {streak.current}
            <small> {plural(streak.current, ["день", "дня", "дней"])}</small>
          </b>
          <div data-slot="sum-dots" aria-hidden="true">
            {last7.map((d) => (
              <i
                key={d}
                className={streak.current && d > addDays(day, -streak.current) ? "on" : ""}
              />
            ))}
          </div>
          <span>рекорд — {streak.best}</span>
        </div>
        <div data-slot="sum-tile" data-k="week">
          <h3>Сделано за неделю</h3>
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
          <h3>Баланс сфер за день</h3>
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
                    {s.id === NO_SPHERE ? "Без сферы" : (sphere(s.id)?.title ?? "Сфера")}{" "}
                    <b>{s.share}%</b>
                  </span>
                ))}
              </div>
            </>
          ) : (
            <span>Пока ничего не сделано — доли появятся с первым делом</span>
          )}
        </div>
      </div>
    </section>
  );
}

// Active habits of a sphere with this week, in the order of All habits. A tap on the mark marks
// today (a count or time habit opens the sheet of the day), a tap on the name opens the habit.
import { useMemo, useState } from "react";
import { HabitDaySheet, type HabitDayTarget } from "~/components/habits/habit-day-sheet";
import { HabitWeekRow } from "~/components/habits/habit-week-row";
import { HabitSheet } from "~/components/today/entry-sheet";
import type { HabitSheetTarget } from "~/components/today/habit-sheet";
import { Button } from "~/components/ui/button";
import { useCollection } from "~/data/use-data";
import { useTodayActions } from "~/data/use-today-board";
import { today } from "~/lib/dates";
import { habitListGroups, habitOnDay } from "~/lib/habits";
import { periodContaining, periodLabel } from "~/lib/sphere-wheel";
import { toBoardHabit } from "~/lib/today-board";

export function SphereHabits({ sphereId }: { sphereId: string }) {
  const habits = useCollection("habits").data ?? [];
  const marksRows = useCollection("habitMarks").data;
  const marks = useMemo(() => new Map((marksRows ?? []).map((m) => [m.id, m])), [marksRows]);
  const nowDay = today();
  const actions = useTodayActions(nowDay);
  const [sheet, setSheet] = useState<HabitSheetTarget>(null);
  const [dayTarget, setDayTarget] = useState<HabitDayTarget>(null);

  const rows = habitListGroups(habits)
    .active.filter((h) => (h.sphereIds ?? []).includes(sphereId))
    .map((h) => ({ ...toBoardHabit(h, nowDay), off: !habitOnDay(h, nowDay, marksRows ?? []) }));
  const week = periodContaining("week", nowDay);
  const newHabit = () => setSheet({ mode: "new", day: nowDay, part: "any", sphereIds: [sphereId] });

  return (
    <div data-slot="sph-habits">
      {rows.length ? (
        <>
          <div data-slot="sph-line">
            <h2 data-slot="pj-label">This week</h2>
            <span>{periodLabel("week", week.from, week.to, nowDay)}</span>
          </div>
          <div data-slot="sph-week">
            {rows.map((h) => (
              <HabitWeekRow
                key={h.id}
                habit={h}
                day={nowDay}
                marks={marks}
                onAmount={setDayTarget}
                withValue
              />
            ))}
          </div>
          <button type="button" data-slot="sph-new" onClick={newHabit}>
            + New habit
          </button>
        </>
      ) : (
        <div data-slot="sph-empty">
          <h2>No habits yet</h2>
          <p>Habits of this sphere appear here with their week.</p>
          <Button variant="ghost" onClick={newHabit}>
            + New habit
          </Button>
        </div>
      )}

      <HabitDaySheet
        target={dayTarget}
        marks={marks}
        onSave={actions.setMark}
        onOpenChange={(open) => !open && setDayTarget(null)}
      />
      <HabitSheet
        target={sheet}
        onOpenChange={(open) => {
          if (!open) setSheet(null);
        }}
      />
    </div>
  );
}

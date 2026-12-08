import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { DayFilterBar, useDayFilter } from "~/components/today/day-filter";
import { DayParts } from "~/components/today/day-parts";
import { DayStrip } from "~/components/today/day-strip";
import { DayTotal } from "~/components/today/day-total";
import { TaskSheet, type TaskSheetTarget } from "~/components/today/task-sheet";
import { TodayHeader } from "~/components/today/today-header";
import { useTodayActions, useTodayBoard } from "~/data/use-today-board";
import { type Day, today } from "~/lib/dates";
import type { BoardTask, PartKey } from "~/lib/today-board";

// «Сегодня»: шапка, полоса дней (П5.3), части дня (П5.4), шторка дела (П5.5).
export const Route = createFileRoute("/_app/")({
  staticData: { view: "today" },
  component: Today,
});

function Today() {
  const [selected, setSelected] = useState<Day>(() => today());
  const [motionNonce, setMotionNonce] = useState(0);
  const [filter, setFilter] = useDayFilter();
  const [sheet, setSheet] = useState<TaskSheetTarget>(null);
  const now = today();
  const board = useTodayBoard(selected);
  const actions = useTodayActions(selected);

  const selectDay = useCallback((day: Day, opts?: { pop?: boolean }) => {
    setSelected(day);
    if (opts?.pop) setMotionNonce((n) => n + 1);
  }, []);

  const openNew = (part: PartKey) => setSheet({ mode: "new", day: selected, part });
  const openEdit = (task: BoardTask) => setSheet({ mode: "edit", taskId: task.id, day: selected });

  return (
    <section aria-label="Сегодня">
      <TodayHeader
        selected={selected}
        today={now}
        onBackToday={() => selectDay(now, { pop: true })}
      />
      <DayStrip selected={selected} motionNonce={motionNonce} onSelect={selectDay} />
      <DayFilterBar value={filter} onChange={setFilter} />
      <DayParts
        day={selected}
        filter={filter}
        tasks={board.tasks}
        projects={board.projects}
        spheres={board.spheres}
        minutesByTask={board.minutesByTask}
        onToggleDone={actions.toggleDone}
        onOpenTask={openEdit}
        onNewTask={openNew}
      />
      <DayTotal
        day={selected}
        tasks={board.tasks}
        projects={board.projects}
        spheres={board.spheres}
        timeEntries={board.timeEntries}
        hidden={filter === "habits"}
      />
      <TaskSheet target={sheet} onOpenChange={(o) => !o && setSheet(null)} />
    </section>
  );
}

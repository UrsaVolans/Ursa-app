import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { DayFilterBar, useDayFilter } from "~/components/today/day-filter";
import { DayTotal } from "~/components/today/day-total";
import { DayStrip } from "~/components/today/day-strip";
import { TaskSheet, type TaskSheetTarget } from "~/components/today/task-sheet";
import { TodayGroups } from "~/components/today/today-groups";
import { TodayHeader } from "~/components/today/today-header";
import { useGroupMode } from "~/components/today/use-group-mode";
import type { TaskDropResult } from "~/components/today/use-task-drag";
import { useTodayActions, useTodayBoard } from "~/data/use-today-board";
import { type Day, today } from "~/lib/dates";
import type { BoardGroupAdd, BoardTask } from "~/lib/today-board";

// «Сегодня»: шапка, полоса дней (П5.3), группировки и перетаскивание (П5.6), шторка дела (П5.5).
export const Route = createFileRoute("/_app/")({
  staticData: { view: "today" },
  component: Today,
});

function Today() {
  const [selected, setSelected] = useState<Day>(() => today());
  const [motionNonce, setMotionNonce] = useState(0);
  const [filter, setFilter] = useDayFilter();
  const [sheet, setSheet] = useState<TaskSheetTarget>(null);
  const { mode, setMode } = useGroupMode();
  const now = today();
  const board = useTodayBoard(selected);
  const actions = useTodayActions(selected);

  const selectDay = useCallback((day: Day, opts?: { pop?: boolean }) => {
    setSelected(day);
    if (opts?.pop) setMotionNonce((n) => n + 1);
  }, []);

  const openNew = (add: BoardGroupAdd) =>
    setSheet({
      mode: "new",
      day: selected,
      part: add.part ?? "any",
      sphereIds: add.sphereIds,
      projectId: add.projectId,
      now: add.now,
    });
  const openEdit = (task: BoardTask) => setSheet({ mode: "edit", taskId: task.id, day: selected });

  const onDrop = useCallback(
    (result: TaskDropResult) => {
      actions.applyDrop({
        mode,
        taskId: result.taskId,
        fromKey: result.fromKey,
        toKey: result.toKey,
        orderedIds: result.orderedIds,
        boardTasks: board.tasks,
      });
    },
    [actions, mode, board.tasks],
  );

  return (
    <section aria-label="Сегодня">
      <TodayHeader
        selected={selected}
        today={now}
        mode={mode}
        onModeChange={setMode}
        onBackToday={() => selectDay(now, { pop: true })}
      />
      <DayStrip selected={selected} motionNonce={motionNonce} onSelect={selectDay} />
      <DayFilterBar value={filter} onChange={setFilter} />
      <TodayGroups
        day={selected}
        mode={mode}
        filter={filter}
        tasks={board.tasks}
        projects={board.projects}
        spheres={board.spheres}
        minutesByTask={board.minutesByTask}
        dragEnabled={actions.cloud.ok}
        onToggleDone={actions.toggleDone}
        onOpenTask={openEdit}
        onNewTask={openNew}
        onDrop={onDrop}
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

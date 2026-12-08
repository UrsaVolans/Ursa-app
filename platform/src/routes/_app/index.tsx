import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { DayFilterBar, useDayFilter } from "~/components/today/day-filter";
import { DayStrip } from "~/components/today/day-strip";
import { DayTotal } from "~/components/today/day-total";
import { InboxSheet } from "~/components/today/inbox-sheet";
import { TaskSheet, type TaskSheetTarget } from "~/components/today/task-sheet";
import { TodayGroups } from "~/components/today/today-groups";
import { TodayHeader } from "~/components/today/today-header";
import { useGroupMode } from "~/components/today/use-group-mode";
import type { TaskDropResult } from "~/components/today/use-task-drag";
import { useAutoshift } from "~/data/use-autoshift";
import { useTodayActions, useTodayBoard } from "~/data/use-today-board";
import { type Day, today } from "~/lib/dates";
import type { BoardGroupAdd, BoardTask } from "~/lib/today-board";

// «Сегодня»: шапка, полоса дней (П5.3), группировки и drag (П5.6), шторка дела (П5.5),
// входящие и автоперенос (П5.7).
export const Route = createFileRoute("/_app/")({
  staticData: { view: "today" },
  component: Today,
});

function Today() {
  const [selected, setSelected] = useState<Day>(() => today());
  const [motionNonce, setMotionNonce] = useState(0);
  const [filter, setFilter] = useDayFilter();
  const [sheet, setSheet] = useState<TaskSheetTarget>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const { mode, setMode } = useGroupMode();
  const now = today();
  const board = useTodayBoard(selected);
  const actions = useTodayActions(selected);
  useAutoshift();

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

  const openInboxAdd = () => {
    setInboxOpen(false);
    setSheet({ mode: "new", day: selected, part: "any", date: null, from: "inbox" });
  };
  const openInboxEdit = (task: BoardTask) => {
    setInboxOpen(false);
    setSheet({
      mode: "edit",
      taskId: task.id,
      day: (task.date as Day | null) || now,
      from: "inbox",
    });
  };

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
      <DayFilterBar value={filter} onChange={setFilter} onOpenInbox={() => setInboxOpen(true)} />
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
      <InboxSheet
        open={inboxOpen}
        onOpenChange={setInboxOpen}
        onAdd={openInboxAdd}
        onOpenTask={openInboxEdit}
      />
      <TaskSheet
        target={sheet}
        onOpenChange={(o) => !o && setSheet(null)}
        onSaved={(info) => {
          if (info.from === "inbox") setInboxOpen(true);
        }}
      />
    </section>
  );
}

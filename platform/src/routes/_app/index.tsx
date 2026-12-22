import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Calendar, useCalendarSlide } from "~/components/today/calendar";
import { DayLogSheet, DayLogs, type DayLogTarget, DayNotesList } from "~/components/today/day-logs";
import { DayPhotoSheet } from "~/components/today/day-photo-sheet";
import { DayFilterBar, useDayFilter } from "~/components/today/day-filter";
import { DayStrip } from "~/components/today/day-strip";
import { DaySummary } from "~/components/today/day-summary";
import { SummaryPulldown } from "~/components/today/summary-pulldown";
import { HabitMarkSheet, type HabitMarkTarget } from "~/components/today/habit-mark-sheet";
import { HabitSheet, type HabitSheetTarget } from "~/components/today/habit-sheet";
import { InboxSheet } from "~/components/today/inbox-sheet";
import { TaskSheet, type TaskSheetTarget } from "~/components/today/task-sheet";
import { TodayGroups } from "~/components/today/today-groups";
import { TodayTimeline } from "~/components/today/today-timeline";
import { SkyArt } from "~/components/shell/sky-art";
import { TodayHeader } from "~/components/today/today-header";
import { useGroupMode } from "~/components/today/use-group-mode";
import type { TaskDropResult } from "~/components/today/use-task-drag";
import { Pill } from "~/components/ui/button";
import { useAutoshift } from "~/data/use-autoshift";
import { useTodayActions, useTodayBoard } from "~/data/use-today-board";
import { type Day, today } from "~/lib/dates";
import { taskPresetFromText } from "~/lib/task-sheet";
import type { BoardGroupAdd, BoardHabit, BoardTask } from "~/lib/today-board";

// Today: header, day strip (P5.3), groupings & drag (P5.6), task sheet (P5.5),
// inbox & autoshift (P5.7), habits (P5.12), All habits link (11.3),
// month calendar (#110), day-summary pull-down (Variant 2): fixed header, list
// scrolls inside the panel (summary-pulldown.tsx).
export const Route = createFileRoute("/_app/")({
  staticData: { view: "today" },
  component: Today,
});

function Today() {
  const [selected, setSelected] = useState<Day>(() => today());
  const [motionNonce, setMotionNonce] = useState(0);
  const [filter, setFilter] = useDayFilter();
  const [sheet, setSheet] = useState<TaskSheetTarget>(null);
  const [habitSheet, setHabitSheet] = useState<HabitSheetTarget>(null);
  const [noteSheet, setNoteSheet] = useState<DayLogTarget>(null);
  const [photoSheetDay, setPhotoSheetDay] = useState<Day | null>(null);
  const [habitMark, setHabitMark] = useState<HabitMarkTarget>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const { mode, setMode } = useGroupMode();
  const calendar = useCalendarSlide();
  const now = today();
  const board = useTodayBoard(selected);
  const actions = useTodayActions(selected);
  useAutoshift();

  const selectDay = useCallback((day: Day, opts?: { pop?: boolean }) => {
    setSelected(day);
    if (opts?.pop) setMotionNonce((n) => n + 1);
  }, []);

  // Calendar: tapping a day jumps to that day, today icon jumps to today; sheet returns.
  const closeCalendar = calendar.close;
  const pickCalendarDay = useCallback(
    (day: Day) => {
      selectDay(day, { pop: true });
      closeCalendar();
    },
    [selectDay, closeCalendar],
  );

  const openNew = (add: BoardGroupAdd) =>
    setSheet({
      mode: "new",
      day: selected,
      part: add.part ?? "any",
      sphereIds: add.sphereIds,
      projectId: add.projectId,
      now: add.now,
    });
  const openNewHabit = (add: BoardGroupAdd) =>
    setHabitSheet({
      mode: "new",
      day: selected,
      part: add.part ?? "any",
      sphereIds: add.sphereIds,
      projectId: add.projectId,
      fromToday: true,
    });
  const openEdit = (task: BoardTask) => setSheet({ mode: "edit", taskId: task.id, day: selected });
  // Tapping a habit opens its detail page (11.4); settings are under "…".
  const navigate = useNavigate();
  const openHabit = (habit: BoardHabit) =>
    void navigate({ to: "/habits/$habitId", params: { habitId: habit.id } });

  const onDrop = useCallback(
    (result: TaskDropResult) => {
      actions.applyDrop({
        mode,
        taskId: result.taskId,
        fromKey: result.fromKey,
        toKey: result.toKey,
        orderedIds: result.orderedIds,
        boardItems: [...board.tasks, ...board.habits],
      });
    },
    [actions, mode, board.tasks, board.habits],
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

  const onHabitTap = (habit: BoardHabit) => {
    const res = actions.tapHabit(habit, board.habitMarksById);
    if (res.openMark) setHabitMark({ habit, day: selected });
  };

  return (
    <>
      {/* Outside the section: the calendar slides it with a transform, which would re-anchor the
          fixed sky layers to the section and make them jump (#555) */}
      <SkyArt screen="today" />
      <section
        aria-label="Today"
        data-slot="today-screen"
        data-cal={calendar.phase === "closed" ? undefined : calendar.phase}
        inert={calendar.phase !== "closed"}
      >
        {/* sky and panel anchor Theme D (theme-d.css): header on sky, content on glass.
          In themes A–C these are plain unstyled containers. */}
        <div data-slot="sky">
          <TodayHeader
            selected={selected}
            today={now}
            mode={mode}
            onModeChange={setMode}
            onBackToday={() => selectDay(now, { pop: true })}
            calendarOpen={calendar.phase === "enter" || calendar.phase === "open"}
            onOpenCalendar={calendar.open}
          />
          <DayStrip
            selected={selected}
            motionNonce={motionNonce}
            onSelect={selectDay}
            onOpenPhoto={setPhotoSheetDay}
          />
        </div>
        {/* Pull-down (stage 2): summary sits behind panel; panel holds handle, filter, and
          independently scrollable list so header and day strip stay pinned */}
        <SummaryPulldown
          summary={
            <DaySummary
              day={selected}
              tasks={board.tasks}
              habits={board.habits}
              marks={board.habitMarksById}
              projects={board.projects}
              spheres={board.spheres}
              onOpenPhoto={() => setPhotoSheetDay(selected)}
            />
          }
          filters={
            <DayFilterBar
              value={filter}
              onChange={setFilter}
              onOpenInbox={() => setInboxOpen(true)}
            />
          }
        >
          {filter === "notes" ? (
            <DayNotesList
              day={selected}
              onOpen={(id) => setNoteSheet({ mode: "edit", id })}
              onNew={() => setNoteSheet({ mode: "new", day: selected })}
              onOpenPhoto={() => setPhotoSheetDay(selected)}
            />
          ) : (
            <>
              {mode === "timeline" ? (
                <TodayTimeline
                  day={selected}
                  filter={filter}
                  tasks={board.tasks}
                  habits={board.habits}
                  habitMarks={board.habitMarksById}
                  projects={board.projects}
                  spheres={board.spheres}
                  minutesByTask={board.minutesByTask}
                  onToggleDone={actions.toggleDone}
                  onOpenTask={openEdit}
                  onOpenHabit={openHabit}
                  onHabitTap={onHabitTap}
                  onHabitMinus={(h, step) => actions.minusHabit(h, step, board.habitMarksById)}
                  onHabitMark={(h) => setHabitMark({ habit: h, day: selected })}
                  onNewTask={openNew}
                  onNewHabit={openNewHabit}
                  onOpenNote={(id) => setNoteSheet({ mode: "edit", id })}
                  onNewNote={() => setNoteSheet({ mode: "new", day: selected })}
                />
              ) : (
                <TodayGroups
                  day={selected}
                  mode={mode}
                  filter={filter}
                  tasks={board.tasks}
                  habits={board.habits}
                  habitMarks={board.habitMarksById}
                  projects={board.projects}
                  spheres={board.spheres}
                  minutesByTask={board.minutesByTask}
                  dragEnabled={actions.cloud.ok}
                  onToggleDone={actions.toggleDone}
                  onOpenTask={openEdit}
                  onOpenHabit={openHabit}
                  onHabitTap={onHabitTap}
                  onHabitMinus={(h, step) => actions.minusHabit(h, step, board.habitMarksById)}
                  onHabitMark={(h) => setHabitMark({ habit: h, day: selected })}
                  onNewTask={openNew}
                  onNewHabit={openNewHabit}
                  onDrop={onDrop}
                />
              )}
              {filter === "habits" ? (
                <div className="mt-sp-3 flex justify-center">
                  <Pill asChild className="text-ink no-underline">
                    <Link to="/habits" data-all-habits="">
                      <Icon name="repeat" size={18} stroke={2} />
                      All habits
                    </Link>
                  </Pill>
                </div>
              ) : null}
              <DayLogs
                day={selected}
                hidden={filter === "habits" || mode === "timeline"}
                onOpen={(id) => setNoteSheet({ mode: "edit", id })}
                onOpenPhoto={() => setPhotoSheetDay(selected)}
              />
            </>
          )}
        </SummaryPulldown>
        <InboxSheet
          open={inboxOpen}
          onOpenChange={setInboxOpen}
          onAdd={openInboxAdd}
          onOpenTask={openInboxEdit}
        />
        <TaskSheet
          target={sheet}
          onOpenChange={(o) => !o && setSheet(null)}
          onOpenHabit={(preset) => {
            setSheet(null);
            setHabitSheet({
              mode: "new",
              day: selected,
              part: preset.part,
              sphereIds: preset.sphereIds,
              projectId: preset.projectId,
              title: preset.title,
              fromToday: true,
            });
          }}
          onOpenNote={(preset) => {
            setSheet(null);
            setNoteSheet({ mode: "new", day: selected, ...preset });
          }}
          onSaved={(info) => {
            if (info.from === "inbox") setInboxOpen(true);
          }}
        />
        <HabitSheet
          target={habitSheet}
          onOpenChange={(o) => !o && setHabitSheet(null)}
          onSwitchToTask={(preset) => {
            setHabitSheet(null);
            setSheet({
              mode: "new",
              day: selected,
              part: preset.part,
              sphereIds: preset.sphereIds,
              projectId: preset.projectId,
              title: preset.title,
            });
          }}
          onSwitchToNote={(preset) => {
            setHabitSheet(null);
            setNoteSheet({ mode: "new", day: selected, ...preset });
          }}
        />
        <DayLogSheet
          target={noteSheet}
          onOpenChange={(o) => !o && setNoteSheet(null)}
          onSwitchKind={(kind, preset) => {
            setNoteSheet(null);
            const part = preset.part ?? "any";
            if (kind === "task") {
              setSheet({
                mode: "new",
                day: selected,
                part,
                sphereIds: preset.sphereIds,
                projectId: preset.projectId,
                ...taskPresetFromText(preset.title),
              });
            } else {
              setHabitSheet({
                mode: "new",
                day: selected,
                part,
                sphereIds: preset.sphereIds,
                projectId: preset.projectId,
                title: preset.title.slice(0, 80),
                fromToday: true,
              });
            }
          }}
        />
        <DayPhotoSheet day={photoSheetDay} onOpenChange={(o) => !o && setPhotoSheetDay(null)} />
        <HabitMarkSheet
          target={habitMark}
          marks={board.habitMarksById}
          cloudOk={actions.cloud.ok}
          onOpenChange={(o) => !o && setHabitMark(null)}
          onSave={async (habitId, day, patch) => actions.setMark(habitId, day, patch)}
        />
        {/* Calendar panel renders in document.body (portal) so parent transform and inert do not affect it */}
        <Calendar
          slide={calendar}
          selected={selected}
          today={now}
          onPick={pickCalendarDay}
          onToday={() => pickCalendarDay(now)}
        />
      </section>
    </>
  );
}

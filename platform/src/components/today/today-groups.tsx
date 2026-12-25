// The list of a day in four groupings: parts of the day, projects, spheres, Now and Later
// (docs/design-reference.md, Today). A part without rows appears only while a row is dragged.
import { useRef } from "react";
import { Icon } from "~/components/icons/icon";
import { HabitDayRow } from "~/components/today/habit-day-row";
import { TaskRow } from "~/components/today/task-row";
import { useTaskDrag, type TaskDropResult } from "~/components/today/use-task-drag";
import type { Day } from "~/lib/dates";
import type { DayFilter } from "~/lib/day-filter";
import type { GroupMode } from "~/lib/group-mode";
import type { HabitMarkRecord } from "~/lib/habits";
import {
  type BoardHabit,
  type BoardItem,
  type BoardProject,
  type BoardSphere,
  type BoardTask,
  cardDone,
  isBoardHabit,
  itemNowOn,
  prepareGroups,
  rowCaption,
  tasksForDay,
} from "~/lib/today-board";

/** What a row of the day does; shared by the groupings and Timeline. */
export type DayRowActions = {
  onToggleDone: (task: BoardTask) => void;
  onOpenTask: (task: BoardTask) => void;
  onOpenHabit: (habit: BoardHabit) => void;
  onHabitTap: (habit: BoardHabit) => void;
  onHabitStep: (habit: BoardHabit, delta: 1 | -1) => void;
  onHabitMark: (habit: BoardHabit) => void;
};

export function TodayGroups({
  day,
  mode,
  filter = "all",
  tasks,
  habits,
  habitMarks,
  projects,
  spheres,
  minutesByTask,
  dragEnabled,
  onNow,
  onDrop,
  ...on
}: DayRowActions & {
  day: Day;
  mode: GroupMode;
  filter?: DayFilter;
  tasks: BoardTask[];
  habits: BoardHabit[];
  habitMarks: ReadonlyMap<string, HabitMarkRecord>;
  projects: Map<string, BoardProject>;
  spheres: BoardSphere[];
  minutesByTask: Map<string, number>;
  dragEnabled: boolean;
  onNow: (item: BoardItem, on: boolean) => void;
  onDrop: (result: TaskDropResult) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  useTaskDrag({ boxRef, enabled: dragEnabled, onDrop });

  const items: BoardItem[] = [
    ...(filter === "habits" ? [] : tasksForDay(tasks, projects, day)),
    ...(filter === "tasks" ? [] : habits),
  ];

  /** Right edge of a row: the grip in Now / Later, "+ Now" in Projects and Spheres. */
  const end = (item: BoardItem) => {
    const inNow = itemNowOn(item, day);
    if (mode === "now")
      return (
        <button
          type="button"
          data-slot="grip"
          aria-label={inNow ? "Take out of Now" : "Move to Now"}
          onClick={() => onNow(item, !inNow)}
        >
          <Icon name="grip" size={18} />
        </button>
      );
    if (mode === "parts" || isBoardHabit(item) || cardDone(item)) return undefined;
    return (
      <button
        type="button"
        data-slot="now-btn"
        aria-pressed={inNow}
        onClick={() => onNow(item, !inNow)}
      >
        <span>{inNow ? "In Now" : "+ Now"}</span>
      </button>
    );
  };

  const row = (item: BoardItem) =>
    isBoardHabit(item) ? (
      <HabitDayRow
        key={item.id}
        habit={item}
        day={day}
        marks={habitMarks}
        end={end(item)}
        onOpen={() => on.onOpenHabit(item)}
        onTap={() => on.onHabitTap(item)}
        onStep={(delta) => on.onHabitStep(item, delta)}
        onOpenMark={() => on.onHabitMark(item)}
      />
    ) : (
      <TaskRow
        key={item.id}
        task={item}
        minutes={minutesByTask.get(item.id) ?? 0}
        caption={rowCaption(item, mode, spheres, projects)}
        end={end(item)}
        onToggleDone={() => on.onToggleDone(item)}
        onOpen={() => on.onOpenTask(item)}
      />
    );

  return (
    <div ref={boxRef} data-slot="parts" data-mode={mode}>
      {items.length ? (
        prepareGroups(mode, items, day, spheres, projects).map((g) => (
          <section
            key={g.key}
            data-slot="part"
            data-g={g.key}
            data-empty={g.items.length ? undefined : ""}
            data-inner-scroll={g.key === "now" ? "" : undefined}
            aria-label={g.title}
          >
            <h2 data-slot="part-name">
              {g.dot ? <i style={{ background: g.dot }} aria-hidden="true" /> : null}
              {g.title}
            </h2>
            {g.items.map(row)}
            {g.key === "now" && !g.items.length ? (
              <p data-slot="now-hint">Drag here from Later</p>
            ) : null}
          </section>
        ))
      ) : (
        <EmptyDay />
      )}
    </div>
  );
}

export function EmptyDay() {
  return (
    <div data-slot="day-empty">
      <p>Nothing planned for this day.</p>
      <small>Add a task with +, or pull one from Inbox.</small>
    </div>
  );
}

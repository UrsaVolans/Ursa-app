// Блоки «Сегодня» во всех режимах группировки — fillTasks() в app/js/today.js (П5.6 / П5.12).
import { useCallback, useRef, useState } from "react";
import { Glow, Icon, PickIcon } from "~/components/icons/icon";
import { AddButton } from "~/components/ui/add-button";
import { Round, roundVariants } from "~/components/ui/button";
import { HabitCard } from "~/components/today/habit-card";
import { TaskCard } from "~/components/today/task-card";
import { useTaskDrag, type TaskDropResult } from "~/components/today/use-task-drag";
import type { Day } from "~/lib/dates";
import type { GroupMode } from "~/lib/group-mode";
import type { HabitMarkRecord } from "~/lib/habits";
import {
  isBoardHabit,
  itemDoneForCount,
  prepareGroups,
  tasksForDay,
  type BoardGroupAdd,
  type BoardHabit,
  type BoardItem,
  type BoardProject,
  type BoardSphere,
  type BoardTask,
  type PartKey,
} from "~/lib/today-board";
import { cn } from "~/lib/utils";

export function TodayGroups({
  day,
  mode,
  filter,
  tasks,
  habits,
  habitMarks,
  projects,
  spheres,
  minutesByTask,
  dragEnabled,
  onToggleDone,
  onOpenTask,
  onOpenHabit,
  onHabitTap,
  onHabitMinus,
  onHabitMark,
  onNewTask,
  onNewHabit,
  onDrop,
}: {
  day: Day;
  mode: GroupMode;
  filter: "all" | "tasks" | "habits";
  tasks: BoardTask[];
  habits: BoardHabit[];
  habitMarks: ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[];
  projects: Map<string, BoardProject>;
  spheres: BoardSphere[];
  minutesByTask: Map<string, number>;
  dragEnabled: boolean;
  onToggleDone: (task: BoardTask) => void;
  onOpenTask: (task: BoardTask) => void;
  onOpenHabit: (habit: BoardHabit) => void;
  onHabitTap: (habit: BoardHabit) => void;
  onHabitMinus: (habit: BoardHabit, step: number) => void;
  onHabitMark: (habit: BoardHabit) => void;
  onNewTask: (add: BoardGroupAdd) => void;
  onNewHabit: (add: BoardGroupAdd) => void;
  onDrop: (result: TaskDropResult) => void;
}) {
  const showTasks = filter !== "habits";
  const showHabits = filter !== "tasks";
  const habitOnly = filter === "habits";
  const [closed, setClosed] = useState<Partial<Record<string, boolean>>>({});
  const boxRef = useRef<HTMLDivElement>(null);

  const dayTasks = showTasks ? tasksForDay(tasks, projects, day) : [];
  const dayHabits = showHabits ? habits : [];
  const items: BoardItem[] = [...dayTasks, ...dayHabits];
  const groups = prepareGroups(mode, items, day, spheres, projects, habitOnly, habitMarks);

  const sphereOf = (id: string) => spheres.find((s) => s.id === id && !s.deletedAt && !s.archived);

  const handleDrop = useCallback(
    (result: TaskDropResult) => {
      onDrop(result);
    },
    [onDrop],
  );

  useTaskDrag({ boxRef, enabled: dragEnabled, onDrop: handleDrop });

  if (!groups.length && habitOnly) {
    return (
      <div data-slot="parts" data-mode={mode}>
        <div data-slot="part">
          <p data-slot="nowhint">На этот день привычек нет</p>
          <AddButton onClick={() => onNewHabit({ part: "any" })}>Добавить привычку</AddButton>
        </div>
      </div>
    );
  }

  return (
    <div ref={boxRef} data-slot="parts" data-mode={mode}>
      {groups.map((g) => {
        const total = g.items.length;
        const doneTotal = g.items.filter((t) => itemDoneForCount(t, day, habitMarks)).length;
        const isClosed = !!closed[g.key];
        const canCollapse = !!g.chev;
        const addLabel = habitOnly ? `Добавить привычку в «${g.title}»` : `Добавить в «${g.title}»`;
        const onAdd = () => (habitOnly ? onNewHabit(g.add) : onNewTask(g.add));

        return (
          <div key={g.key} data-slot="part" data-g={g.key} className={cn(g.dim && "is-later")}>
            <div data-slot="parthead">
              {canCollapse ? (
                <button
                  type="button"
                  data-slot="part-toggle"
                  className="flex min-w-0 flex-1 items-center gap-sp-5 text-left"
                  aria-expanded={!isClosed}
                  onClick={() => setClosed((c) => ({ ...c, [g.key]: !c[g.key] }))}
                >
                  <GroupIcon g={g} closed={isClosed} />
                  <h2>
                    {g.title.toUpperCase()}
                    <span data-slot="count">{total ? `${doneTotal}/${total}` : ""}</span>
                  </h2>
                </button>
              ) : (
                <>
                  <GroupIcon g={g} closed={false} />
                  <h2>
                    {g.title.toUpperCase()}
                    <span data-slot="count">{total ? `${doneTotal}/${total}` : ""}</span>
                  </h2>
                </>
              )}
              {/* Добавить — только этим плюсиком в пунктирном кружке, строки «Добавить задачу» нет (#145) */}
              <Round
                size="m"
                data-slot="part-new"
                aria-label={addLabel}
                className="bg-transparent text-ink3"
                onClick={onAdd}
              >
                {/* Нажимать — по всей кнопке 40 px (Round M), а видно только пунктирный
                    кружок 19 px, как у прежней строки «Добавить …» (size-add-dot) */}
                <span
                  aria-hidden="true"
                  data-slot="part-new-dot"
                  className="grid size-add-dot place-items-center rounded-pill border-2 border-dashed border-line"
                >
                  <Icon name="plus" size={11} stroke={2.5} />
                </span>
              </Round>
            </div>
            {!isClosed ? (
              <>
                <div data-slot="tasks" data-list={g.key}>
                  {g.items.map((t) => {
                    if (isBoardHabit(t)) {
                      const project = t.projectId ? projects.get(t.projectId) : undefined;
                      const liveProject = project && !project.deletedAt ? project : undefined;
                      return (
                        <HabitCard
                          key={t.id}
                          habit={t}
                          day={day}
                          marks={habitMarks}
                          project={liveProject}
                          onOpen={() => onOpenHabit(t)}
                          onTap={() => onHabitTap(t)}
                          onMinus={(step) => onHabitMinus(t, step)}
                          onOpenMark={() => onHabitMark(t)}
                        />
                      );
                    }
                    const sps = t.sphereIds.map(sphereOf).filter((s): s is BoardSphere => !!s);
                    const project = t.projectId ? projects.get(t.projectId) : undefined;
                    const liveProject = project && !project.deletedAt ? project : undefined;
                    const mins = minutesByTask.get(t.id) ?? 0;
                    return (
                      <TaskCard
                        key={t.id}
                        task={t}
                        minutes={mins}
                        spheres={sps}
                        project={liveProject}
                        groupMode={mode}
                        groupKey={g.key}
                        onToggleDone={() => onToggleDone(t)}
                        onOpen={() => onOpenTask(t)}
                      />
                    );
                  })}
                </div>
                {g.key === "now" && !g.items.length ? (
                  <p data-slot="nowhint">
                    Перетащи сюда 1–3 {habitOnly ? "привычки" : "дела"} из «Потом»
                  </p>
                ) : null}
              </>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function GroupIcon({
  g,
  closed,
}: {
  g: {
    sphere?: BoardSphere | null;
    icon?: "chevron" | "none" | "now" | "later" | "project";
    projectIcon?: string | null;
    chev?: boolean;
  };
  closed: boolean;
}) {
  if (g.sphere) {
    return (
      <span data-slot="part-ic" aria-hidden="true">
        <Glow color={g.sphere.color} icon={g.sphere.icon} size="s" />
      </span>
    );
  }
  if (g.icon === "project") {
    return (
      <span data-slot="part-ic" aria-hidden="true">
        <PickIcon name={g.projectIcon} size={18} />
      </span>
    );
  }
  const soft = roundVariants({ size: "m" });
  if (g.icon === "none" || g.icon === "now" || g.icon === "later") {
    return (
      <span data-slot="part-ic" className={soft} aria-hidden="true">
        <Icon name={g.icon} size={18} />
      </span>
    );
  }
  return (
    <span data-slot="part-ic" className={soft} aria-hidden="true">
      <Icon name={closed ? "chevronDown" : "chevronUp"} size={16} stroke={2.2} />
    </span>
  );
}

export type { BoardGroupAdd, PartKey };

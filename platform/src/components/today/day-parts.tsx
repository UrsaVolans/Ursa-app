// Блоки частей дня — fillTasks() в режиме parts (app/js/today.js).
import { useState } from "react";
import { Icon } from "~/components/icons/icon";
import { AddButton } from "~/components/ui/add-button";
import { Round } from "~/components/ui/button";
import { TaskCard } from "~/components/today/task-card";
import type { Day } from "~/lib/dates";
import {
  partGroups,
  tasksForDay,
  type BoardProject,
  type BoardSphere,
  type BoardTask,
  type PartKey,
} from "~/lib/today-board";

export function DayParts({
  day,
  filter,
  tasks,
  projects,
  spheres,
  minutesByTask,
  onToggleDone,
  onOpenTask,
  onNewTask,
}: {
  day: Day;
  filter: "all" | "tasks" | "habits";
  tasks: BoardTask[];
  projects: Map<string, BoardProject>;
  spheres: BoardSphere[];
  minutesByTask: Map<string, number>;
  onToggleDone: (task: BoardTask) => void;
  onOpenTask: (task: BoardTask) => void;
  onNewTask: (part: PartKey) => void;
}) {
  const showTasks = filter !== "habits";
  const habitOnly = filter === "habits";
  const [closed, setClosed] = useState<Partial<Record<PartKey, boolean>>>({});

  const items = showTasks ? tasksForDay(tasks, projects, day) : [];
  const groups = partGroups(items);
  const visible = habitOnly ? [] : groups;

  const sphereOf = (id: string) => spheres.find((s) => s.id === id && !s.deletedAt && !s.archived);

  if (!visible.length && habitOnly) {
    return (
      <div data-slot="parts" data-mode="parts">
        <div data-slot="part">
          <p data-slot="nowhint">На этот день привычек нет</p>
          <AddButton onClick={() => onNewTask("any")}>Добавить привычку</AddButton>
        </div>
      </div>
    );
  }

  return (
    <div data-slot="parts" data-mode="parts">
      {visible.map((g) => {
        const total = g.items.length;
        const doneTotal = g.items.filter((t) => t.status === "done").length;
        const isClosed = !!closed[g.key];
        return (
          <div key={g.key} data-slot="part" data-g={g.key}>
            <div data-slot="parthead">
              <button
                type="button"
                data-slot="part-toggle"
                className="flex min-w-0 flex-1 items-center gap-sp-5 text-left"
                aria-expanded={!isClosed}
                onClick={() => setClosed((c) => ({ ...c, [g.key]: !c[g.key] }))}
              >
                <span data-slot="part-ic" aria-hidden="true">
                  <Icon name={isClosed ? "chevronDown" : "chevronUp"} size={16} stroke={2.2} />
                </span>
                <h2>
                  {g.title.toUpperCase()}
                  <span data-slot="count">{total ? `${doneTotal}/${total}` : ""}</span>
                </h2>
              </button>
              <Round
                size="m"
                className="bg-transparent shadow-none"
                aria-label={`Добавить в «${g.title}»`}
                onClick={() => onNewTask(g.key)}
              >
                <Icon name="plus" size={18} stroke={2} />
              </Round>
            </div>
            {!isClosed ? (
              <>
                <AddButton onClick={() => onNewTask(g.key)}>Добавить задачу</AddButton>
                <div data-slot="tasks" data-list={g.key}>
                  {g.items.map((t) => {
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
                        onToggleDone={() => onToggleDone(t)}
                        onOpen={() => onOpenTask(t)}
                      />
                    );
                  })}
                </div>
              </>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

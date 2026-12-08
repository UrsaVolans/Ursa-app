// Экран проекта: данные, статусы, дела (П5.9 / #197). Образец — app/js/project.js.
// Вехи (#198) и заметки/фото (#199) — не здесь: место оставляем, без заглушек.
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { Icon, PickIcon } from "~/components/icons/icon";
import type { PickIconName } from "~/components/icons/paths";
import { ProjectEdit, type ProjectEditTarget } from "~/components/projects/project-edit";
import { useCoverTone } from "~/components/projects/use-cover-tone";
import {
  type ProjectDragResult,
  useProjectTaskDrag,
} from "~/components/projects/use-project-task-drag";
import { VisionText } from "~/components/projects/vision-text";
import { TaskCard } from "~/components/today/task-card";
import { TaskSheet, type TaskSheetTarget } from "~/components/today/task-sheet";
import { AddButton } from "~/components/ui/add-button";
import { Button, Round } from "~/components/ui/button";
import { toast } from "~/components/ui/toast";
import type { ProjectRow, Row } from "~/data/collections";
import { listProjectTimeMinutes } from "~/data/today-data";
import { requestAutoshiftAgain } from "~/data/use-autoshift";
import { RELOAD_MS, useCloud, useCollection, useRecords } from "~/data/use-data";
import { taskSpheresQuery } from "~/data/use-today-board";
import { type Day, today } from "~/lib/dates";
import { dayLabelShort, fmtMin } from "~/lib/format";
import {
  PROJECT_STATUSES,
  closedAtForStatus,
  currentYear,
  doneMinutes,
  mainSphere,
  okCover,
  pastelGradient,
  projectDeadlineText,
  projectStats,
  projectTaskBuckets,
  statusOf,
  toggleProjectStatus,
} from "~/lib/projects";
import { SPHERE_COLORS } from "~/lib/spheres";
import type { BoardProject, BoardSphere, BoardTask } from "~/lib/today-board";
import { cn } from "~/lib/utils";

const FALLBACK_COLOR = SPHERE_COLORS[3]!;
const LOAD_TIMEOUT_MS = 10_000;

function projectTimeQuery(projectId: string) {
  return {
    queryKey: ["project-time", projectId] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      listProjectTimeMinutes({
        data: { projectId },
        signal: AbortSignal.any([signal, AbortSignal.timeout(LOAD_TIMEOUT_MS)]),
      }),
    staleTime: RELOAD_MS,
    refetchOnWindowFocus: true,
    retry: false,
  };
}

export function ProjectScreen({ projectId }: { projectId: string }) {
  const projectsQ = useCollection("projects");
  const spheresQ = useCollection("spheres");
  const tasksQ = useCollection("tasks");
  const linksQ = useQuery(taskSpheresQuery);
  const timeQ = useQuery(projectTimeQuery(projectId));
  const projects = useRecords("projects");
  const tasksRec = useRecords("tasks");
  const cloud = useCloud(["projects", "tasks", "spheres"]);

  const [doneOpen, setDoneOpen] = useState(false);
  const [edit, setEdit] = useState<ProjectEditTarget>(null);
  const [sheet, setSheet] = useState<TaskSheetTarget>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const project = (projectsQ.data ?? []).find((p) => p.id === projectId && !p.deletedAt) as
    | ProjectRow
    | undefined;

  const hasCover = okCover(project?.cover);
  const tone = useCoverTone(hasCover ? project!.cover : null);

  const spheres = useMemo(() => spheresQ.data ?? [], [spheresQ.data]);
  const allProjects = useMemo(() => projectsQ.data ?? [], [projectsQ.data]);
  const spheresByTask = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const row of linksQ.data ?? []) {
      const list = map.get(row.taskId) ?? [];
      list.push(row.sphereId);
      map.set(row.taskId, list);
    }
    return map;
  }, [linksQ.data]);

  const boardTasks: BoardTask[] = useMemo(() => {
    return (tasksQ.data ?? [])
      .filter((t) => !t.deletedAt && t.projectId === projectId)
      .map((t) => ({
        id: t.id,
        title: t.title,
        note: t.note,
        date: t.date,
        dayPart: t.dayPart,
        status: t.status,
        order: t.order,
        orderS: t.orderS,
        orderP: t.orderP,
        orderN: t.orderN,
        nowDay: t.nowDay,
        projectId: t.projectId,
        deletedAt: t.deletedAt,
        createdAt: t.createdAt,
        sphereIds: spheresByTask.get(t.id) ?? [],
      }));
  }, [tasksQ.data, projectId, spheresByTask]);

  const minutesByTask = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of timeQ.data ?? []) {
      if (e.minutes > 0) map.set(e.taskId, e.minutes);
    }
    return map;
  }, [timeQ.data]);

  const boardSpheres: BoardSphere[] = useMemo(
    () =>
      spheres.map((s) => ({
        id: s.id,
        title: s.title,
        color: s.color,
        icon: s.icon,
        order: s.order,
        deletedAt: s.deletedAt,
        archived: s.archived,
      })),
    [spheres],
  );

  const buckets = useMemo(
    () =>
      project ? projectTaskBuckets(project, boardTasksWithDone(boardTasks, tasksQ.data)) : null,
    [project, boardTasks, tasksQ.data],
  );

  const stats = useMemo(
    () => projectStats(projectId, boardTasks, minutesByTask),
    [projectId, boardTasks, minutesByTask],
  );

  const setStatus = (pressed: "done" | "frozen" | "cancelled") => {
    if (!project || !cloud.ok) {
      if (!cloud.ok) toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
      return;
    }
    const next = toggleProjectStatus(statusOf(project), pressed);
    projects.save({
      id: project.id,
      status: next,
      closedAt: closedAtForStatus(next, project),
    });
    if (next === "active") requestAutoshiftAgain();
  };

  const setNextTask = useCallback(
    (nextTaskId: string | null) => {
      if (!project || !cloud.ok) {
        if (!cloud.ok) toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
        return;
      }
      projects.save({ id: project.id, nextTaskId });
      if (nextTaskId) {
        const t = boardTasks.find((x) => x.id === nextTaskId);
        toast(`Следующий шаг: ${t?.title || ""}`);
      }
    },
    [project, cloud, projects, boardTasks],
  );

  const onDragDrop = useCallback(
    (result: ProjectDragResult) => {
      if (result.kind === "set") setNextTask(result.taskId);
      else if (result.kind === "clear") setNextTask(null);
    },
    [setNextTask],
  );

  useProjectTaskDrag({
    boxRef: bodyRef,
    enabled: cloud.ok && !!project,
    onDrop: onDragDrop,
  });

  if (!project || !buckets) {
    // Нет проекта (удалили / битый id вроде /projects/demo) — шапка с «Назад», как заглушка П5.1.
    return (
      <section aria-label="Проект">
        <CloudNotice colls={["projects", "tasks", "spheres"]} />
        <div data-slot="phead">
          <Round asChild aria-label="Назад">
            <Link to="/projects">
              <Icon name="back" stroke={2} />
            </Link>
          </Round>
          <span data-slot="phtitle" />
        </div>
      </section>
    );
  }

  const st = PROJECT_STATUSES[statusOf(project)];
  const cur = statusOf(project);
  const deadline = projectDeadlineText(project);
  const projectSpheres = (project.sphereIds ?? [])
    .map((id) => spheres.find((s) => s.id === id && !s.deletedAt))
    .filter(Boolean) as Row<"spheres">[];
  const sp = mainSphere(project, spheres);
  const color = sp?.color || FALLBACK_COLOR;
  const usePastel = !hasCover || tone.failed;
  const bg = usePastel ? pastelGradient(color) : `url("${project.cover}")`;
  const boardProject: BoardProject = {
    id: project.id,
    title: project.title,
    status: project.status,
    deletedAt: project.deletedAt,
    icon: project.icon,
    order: project.order,
  };
  const doneMin = doneMinutes(
    buckets.done.map((t) => t.id),
    minutesByTask,
  );
  const now = today();

  const openTask = (task: BoardTask) =>
    setSheet({ mode: "edit", taskId: task.id, day: (task.date as Day | null) || now });

  const toggleDone = (task: BoardTask) => {
    const done = task.status !== "done";
    tasksRec.save({
      id: task.id,
      status: done ? "done" : "open",
      doneAt: done ? new Date() : null,
    });
  };

  const card = (task: BoardTask & { doneAt?: Date | string | null }, withDate: boolean) => (
    <TaskCard
      key={task.id}
      task={task}
      minutes={minutesByTask.get(task.id) ?? 0}
      spheres={boardSpheres.filter((s) => task.sphereIds.includes(s.id))}
      project={boardProject}
      dateLabel={withDate && task.date ? dayLabelShort(task.date as Day) : undefined}
      dragOpen={task.status === "open"}
      dragHasDate={!!task.date}
      onToggleDone={() => toggleDone(task)}
      onOpen={() => openTask(task)}
    />
  );

  return (
    <section aria-label="Проект" data-project-screen>
      <CloudNotice colls={["projects", "tasks", "spheres"]} />
      <div data-slot="phead">
        <Round asChild aria-label="Назад">
          <Link to="/projects">
            <Icon name="back" stroke={2} />
          </Link>
        </Round>
        <span data-slot="phtitle" />
        <Round aria-label="Настройки проекта" onClick={() => setEdit({ id: project.id })}>
          <Icon name="edit" size={20} />
        </Round>
      </div>

      <div ref={bodyRef} data-slot="pjbody">
        <div
          data-slot="pjcover"
          className={cn(usePastel && "nocover light", !usePastel && tone.light && "lightcover")}
          style={{ backgroundImage: bg }}
        >
          <i className="pshade" aria-hidden="true" />
          <div className="pside tl">
            <span className="ppill">
              <PickIcon name={(project.icon as PickIconName) || "star"} size={20} />
            </span>
          </div>
        </div>

        <div data-slot="pjtitle">
          <div data-slot="pjmeta">
            <h2>{project.title || "Без названия"}</h2>
            {projectSpheres.length ? (
              <span data-slot="pjsph">
                {/* Как в прототипе: точка₁ → название (+N) → точки остальных */}
                <i style={{ background: projectSpheres[0]!.color }} aria-hidden="true" />
                {`${projectSpheres[0]!.title}${projectSpheres.length > 1 ? ` +${projectSpheres.length - 1}` : ""}`}
                {projectSpheres.slice(1).map((x) => (
                  <i key={x.id} style={{ background: x.color }} aria-hidden="true" />
                ))}
              </span>
            ) : null}
          </div>
          <div data-slot="pjright">
            <div data-slot="pjst" className={`st-${cur}`}>
              <Icon name={st.icon} size={15} stroke={2} />
              {st.t}
            </div>
            {deadline ? (
              <div data-slot="pjdl" className={cn(deadline.late && "late")}>
                {deadline.text}
              </div>
            ) : null}
          </div>
        </div>

        {/* Место под переключатель «Данные / Заметки» (#199) — без заглушки */}

        {project.vision.trim() ? (
          <VisionText text={project.vision} onOpenSettings={() => setEdit({ id: project.id })} />
        ) : (
          <button type="button" data-slot="pjaddv" onClick={() => setEdit({ id: project.id })}>
            <Icon name="plus" size={18} stroke={2} />
            Добавить видение
          </button>
        )}

        <div data-slot="pjstats">
          {(
            [
              ["Затрачено", stats.min ? fmtMin(stats.min) : "--"],
              ["Сделано", stats.done || "--"],
              ["Привычки", "--"],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <b>{v}</b>
            </div>
          ))}
        </div>

        <div data-slot="pjact" data-project-status={cur}>
          <Button
            variant="ghost"
            data-pjbtn="done"
            className={cn("pjbtn border-2 border-transparent", cur === "done" && "on st-done")}
            style={
              cur === "done"
                ? {
                    background: "var(--st-done-bg)",
                    color: "var(--st-done)",
                    borderColor: "var(--st-done-line)",
                  }
                : undefined
            }
            aria-pressed={cur === "done"}
            aria-label="Завершить проект"
            onClick={() => setStatus("done")}
          >
            {cur === "done" ? "Завершён" : "Завершить"}
          </Button>
          <Round
            data-pjbtn="frozen"
            className={cn(
              "pjbtn border-2 border-transparent shadow-none",
              cur === "frozen" && "on st-frozen",
            )}
            style={
              cur === "frozen"
                ? {
                    background: "var(--st-frozen-bg)",
                    color: "var(--st-frozen)",
                    borderColor: "var(--st-frozen-line)",
                  }
                : undefined
            }
            aria-pressed={cur === "frozen"}
            aria-label="Заморозить"
            onClick={() => setStatus("frozen")}
          >
            <Icon name="statusFrozen" size={20} />
          </Round>
          <Round
            data-pjbtn="cancelled"
            className={cn(
              "pjbtn border-2 border-transparent shadow-none",
              cur === "cancelled" && "on st-cancelled",
            )}
            style={
              cur === "cancelled"
                ? {
                    background: "var(--st-cancelled-bg)",
                    color: "var(--late)",
                    borderColor: "var(--st-cancelled-line)",
                  }
                : undefined
            }
            aria-pressed={cur === "cancelled"}
            aria-label="Отменить"
            onClick={() => setStatus("cancelled")}
          >
            <Icon name="statusCancelled" size={20} />
          </Round>
        </div>

        {/* Место под полосу вех (#198) — без заглушки */}

        <div data-slot="pjsec" className="pjsec">
          <div className="parthead">
            <h2>ПРИВЫЧКИ</h2>
          </div>
          <p data-slot="soon">Появятся вместе с привычками</p>
        </div>

        <div data-slot="pjsec" className="pjsec" data-sec="next">
          <div className="parthead">
            <h2>СЛЕДУЮЩИЙ ШАГ</h2>
          </div>
          <div data-slot="pjslot" className={cn(buckets.next && "has")} id="pjSlot">
            {buckets.next ? card(buckets.next, true) : "Выбери следующий шаг"}
          </div>
        </div>

        {buckets.dated.length ? (
          <div data-slot="pjsec" className="pjsec" data-sec="dated">
            <div className="parthead">
              <h2>
                С ДАТОЙ
                <span className="count">{buckets.dated.length}</span>
              </h2>
            </div>
            <div data-slot="tasks" className="tasks">
              {buckets.dated.map((t) => card(t, true))}
            </div>
          </div>
        ) : null}

        {buckets.someday.length ? (
          <div data-slot="pjsec" className="pjsec" data-sec="some">
            <div className="parthead">
              <h2>
                КОГДА-НИБУДЬ
                <span className="count">{buckets.someday.length}</span>
              </h2>
            </div>
            <div data-slot="tasks" className="tasks">
              {buckets.someday.map((t) => card(t, false))}
            </div>
          </div>
        ) : null}

        <AddButton
          onClick={() => {
            if (!cloud.ok) {
              toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
              return;
            }
            setSheet({
              mode: "new",
              day: now,
              part: "any",
              projectId: project.id,
              sphereIds: (project.sphereIds ?? []).slice(),
              date: null,
            });
          }}
        >
          Добавить задачу
        </AddButton>

        {buckets.done.length ? (
          <div data-slot="pjsec" className="pjsec">
            <div
              className="parthead tap"
              role="button"
              tabIndex={0}
              onClick={() => setDoneOpen((o) => !o)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setDoneOpen((o) => !o);
                }
              }}
            >
              <Round
                size="m"
                aria-expanded={doneOpen}
                aria-label={doneOpen ? "Свернуть" : "Развернуть"}
                className="shadow-none"
                onClick={(e) => {
                  e.stopPropagation();
                  setDoneOpen((o) => !o);
                }}
              >
                <Icon name={doneOpen ? "chevronUp" : "chevronDown"} size={16} stroke={2.2} />
              </Round>
              <h2>
                ЗАВЕРШЕНО
                <span className="count">
                  {buckets.done.length}
                  {doneMin ? ` · ${fmtMin(doneMin)}` : ""}
                </span>
              </h2>
            </div>
            {doneOpen ? (
              <div data-slot="tasks" className="tasks">
                {buckets.done.map((t) => card(t, true))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <ProjectEdit
        target={edit}
        onOpenChange={(o) => {
          if (!o) setEdit(null);
        }}
        projects={allProjects}
        spheres={spheres}
        defaultYear={project.year || currentYear()}
      />
      <TaskSheet target={sheet} onOpenChange={(o) => !o && setSheet(null)} />
    </section>
  );
}

/** doneAt нужен для сортировки «Завершено», в BoardTask его нет — подмешиваем. */
function boardTasksWithDone(
  board: BoardTask[],
  rows: Row<"tasks">[] | undefined,
): (BoardTask & { doneAt?: Date | string | null })[] {
  const doneAt = new Map((rows ?? []).map((t) => [t.id, t.doneAt]));
  return board.map((t) => ({ ...t, doneAt: doneAt.get(t.id) ?? null }));
}

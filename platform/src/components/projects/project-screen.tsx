// Project screen: details, statuses, tasks (P5.9 / #197). Based on prototype
// Project notes and photos live in a separate view mode (P5.11 / #199).
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { Icon, PickIcon } from "~/components/icons/icon";
import type { PickIconName } from "~/components/icons/paths";
import { ProjectEdit, type ProjectEditTarget } from "~/components/projects/project-edit";
import { MilestoneBar } from "~/components/projects/milestone-bar";
import { ProjectNotesPanel } from "~/components/projects/project-notes";
import { useCoverTone } from "~/components/projects/use-cover-tone";
import {
  type ProjectDragResult,
  useProjectTaskDrag,
} from "~/components/projects/use-project-task-drag";
import { VisionText } from "~/components/projects/vision-text";
import { HabitCard } from "~/components/today/habit-card";
import { HabitMarkSheet, type HabitMarkTarget } from "~/components/today/habit-mark-sheet";
import { HabitSheet, type HabitSheetTarget } from "~/components/today/habit-sheet";
import { TaskCard } from "~/components/today/task-card";
import { TaskSheet, type TaskSheetTarget } from "~/components/today/task-sheet";
import { AddButton } from "~/components/ui/add-button";
import { Button, Round } from "~/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { Segmented } from "~/components/ui/segmented";
import { toast } from "~/components/ui/toast";
import type { ProjectRow, Row } from "~/data/collections";
import { requestAutoshiftAgain } from "~/data/use-autoshift";
import { useCloud, useCollection, useRecords } from "~/data/use-data";
import { useProjectMinutes } from "~/data/use-project-time";
import { taskSpheresQuery, useTodayActions } from "~/data/use-today-board";
import { type Day, today } from "~/lib/dates";
import { dayLabelShort, fmtMin } from "~/lib/format";
import { habitOnDay, projectHabits, type HabitMarkRecord } from "~/lib/habits";
import type { BoardHabit } from "~/lib/today-board";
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
import { type BoardProject, type BoardSphere, type BoardTask, listCard } from "~/lib/today-board";
import { cn } from "~/lib/utils";

const FALLBACK_COLOR = SPHERE_COLORS[3]!;

/** Active status button: background, border, and status color. Uses aria-pressed: to override
 * Round's aria-pressed:bg-sel and Button's bg-gray-soft (tailwind-merge keeps ours). */
const PRESSED = {
  done: "border-2 border-transparent aria-pressed:border-st-done-line aria-pressed:bg-st-done-bg aria-pressed:text-st-done",
  frozen:
    "border-2 border-transparent aria-pressed:border-st-frozen-line aria-pressed:bg-st-frozen-bg aria-pressed:text-st-frozen",
  closed:
    "border-2 border-transparent aria-pressed:border-st-closed-line aria-pressed:bg-st-closed-bg aria-pressed:text-st-closed",
  cancelled:
    "border-2 border-transparent aria-pressed:border-st-cancelled-line aria-pressed:bg-st-cancelled-bg aria-pressed:text-late",
} as const;

export function ProjectScreen({ projectId }: { projectId: string }) {
  const projectsQ = useCollection("projects");
  const spheresQ = useCollection("spheres");
  const tasksQ = useCollection("tasks");
  const habitsQ = useCollection("habits");
  const marksQ = useCollection("habitMarks");
  const linksQ = useQuery(taskSpheresQuery);
  const actions = useTodayActions(today());
  const minutesByTask = useProjectMinutes(projectId);
  const projects = useRecords("projects");
  const cloud = useCloud(["projects", "tasks", "habits", "habitMarks", "spheres", "milestones"]);

  const [doneOpen, setDoneOpen] = useState(false);
  const [edit, setEdit] = useState<ProjectEditTarget>(null);
  const [scrollToMilestones, setScrollToMilestones] = useState(false);
  const [notesView, setNotesView] = useState<{ projectId: string; selected: boolean }>({
    projectId,
    selected: false,
  });
  const [sheet, setSheet] = useState<TaskSheetTarget>(null);
  const [habitSheet, setHabitSheet] = useState<HabitSheetTarget>(null);
  const [habitMark, setHabitMark] = useState<HabitMarkTarget>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const showingNotes = notesView.projectId === projectId && notesView.selected;
  const nowDay = today();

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
        repeat: t.repeat,
        repeatDone: t.repeatDone,
        repeatSkip: t.repeatSkip,
      }));
  }, [tasksQ.data, projectId, spheresByTask]);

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

  // Recurring task appears in lists using its today or nearest upcoming occurrence (#334).
  const buckets = useMemo(() => {
    if (!project) return null;
    const cards = boardTasks.map((t) => listCard(t, nowDay));
    return projectTaskBuckets(project, boardTasksWithDone(cards, tasksQ.data));
  }, [project, boardTasks, tasksQ.data, nowDay]);

  const stats = useMemo(
    () => projectStats(projectId, boardTasks, minutesByTask),
    [projectId, boardTasks, minutesByTask],
  );

  const setStatus = (pressed: "done" | "frozen" | "closed" | "cancelled") => {
    if (!project || !cloud.ok) {
      if (!cloud.ok) toast(`Cloud offline (${cloud.reason}) — nothing saved`);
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
        if (!cloud.ok) toast(`Cloud offline (${cloud.reason}) — nothing saved`);
        return;
      }
      projects.save({ id: project.id, nextTaskId });
      if (nextTaskId) {
        const t = boardTasks.find((x) => x.id === nextTaskId);
        toast(`Next step: ${t?.title || ""}`);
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

  const markRows: HabitMarkRecord[] = useMemo(
    () =>
      (marksQ.data ?? []).map((m) => ({
        id: m.id,
        habitId: m.habitId,
        day: m.day,
        value: m.value,
        slip: m.slip,
        deletedAt: m.deletedAt,
      })),
    [marksQ.data],
  );
  const habitMarksById = useMemo(() => new Map(markRows.map((m) => [m.id, m])), [markRows]);
  const boardHabits: BoardHabit[] = useMemo(() => {
    return projectHabits(habitsQ.data ?? [], projectId).map((h) => ({
      itemKind: "habit" as const,
      id: h.id,
      title: h.title,
      habitKind: h.kind,
      dir: h.dir,
      goal: h.goal,
      unit: h.unit ?? "",
      step: h.step ?? null,
      weekdays: h.weekdays ?? [0, 1, 2, 3, 4, 5, 6],
      dayPart: h.dayPart || "any",
      color: h.color,
      order: h.order ?? null,
      orderS: h.orderS ?? null,
      orderP: h.orderP ?? null,
      orderN: h.orderN ?? null,
      nowDay: h.nowDay ?? null,
      projectId: h.projectId ?? null,
      archived: !!h.archived,
      startDate: h.startDate ?? null,
      endDate: h.endDate ?? null,
      deletedAt: h.deletedAt ?? null,
      createdAt: h.createdAt ?? new Date(0),
      updatedAt: h.updatedAt ?? null,
      sphereIds: h.sphereIds ?? [],
    }));
  }, [habitsQ.data, projectId]);
  const habitsOnToday = boardHabits.filter((h) =>
    habitOnDay(
      {
        id: h.id,
        title: h.title,
        kind: h.habitKind,
        dir: h.dir,
        goal: h.goal,
        weekdays: h.weekdays,
        archived: h.archived,
        startDate: h.startDate,
        endDate: h.endDate,
        createdAt: h.createdAt,
        updatedAt: h.updatedAt,
        color: h.color,
      },
      nowDay,
      markRows,
    ),
  );

  if (!project || !buckets) {
    // Project missing (deleted or invalid id like /projects/demo) — header with Back button, like P5.1 stub.
    return (
      <section aria-label="Project">
        <CloudNotice colls={["projects", "tasks", "habits", "spheres", "milestones"]} />
        <div data-slot="phead">
          <Round asChild aria-label="Back">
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
      onToggleDone={() => actions.toggleDone(task)}
      onOpen={() => openTask(task)}
    />
  );

  return (
    <section aria-label="Project" data-project-screen>
      <CloudNotice colls={["projects", "tasks", "spheres", "milestones"]} />
      {/* sky and panel are theme D hooks (theme-d.css); ordinary blocks in themes A–C */}
      <div data-slot="sky">
        <div data-slot="phead">
          <Round asChild aria-label="Back">
            <Link to="/projects">
              <Icon name="back" stroke={2} />
            </Link>
          </Round>
          <span data-slot="phtitle" />
          <Round
            aria-label={project.starred ? "Remove from focus" : "Add to focus"}
            aria-pressed={Boolean(project.starred)}
            onClick={() => {
              const next = !project.starred;
              projects.save({ id: project.id, starred: next });
              toast(next ? "Added to focus" : "Removed from focus");
            }}
          >
            <PickIcon name="star" size={18} />
          </Round>
          <Menu>
            <MenuTrigger asChild>
              <Round aria-label="More">
                <Icon name="more" size={20} />
              </Round>
            </MenuTrigger>
            <MenuContent label="Project actions" size="s">
              <MenuItem
                onSelect={() => {
                  const next = !project.starred;
                  projects.save({ id: project.id, starred: next });
                  toast(next ? "Added to focus" : "Removed from focus");
                }}
              >
                <PickIcon name="star" size={18} />
                <span>{project.starred ? "Remove from focus" : "Add to focus"}</span>
              </MenuItem>
              <MenuItem onSelect={() => setEdit({ id: project.id })}>
                <Icon name="edit" size={18} stroke={1.9} />
                <span>Project settings</span>
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
      </div>

      <div ref={bodyRef} data-slot="pjbody" data-panel="">
        <div
          data-slot="pjcover"
          className={cn(usePastel && "nocover light", !usePastel && tone.light && "lightcover")}
          style={{ backgroundImage: bg }}
        >
          <div className="pside tl">
            <span className="ppill">
              <PickIcon name={(project.icon as PickIconName) || "star"} size={20} />
            </span>
          </div>
        </div>

        <div data-slot="pjtitle">
          <div data-slot="pjmeta">
            <h2>{project.title || "Untitled"}</h2>
            {projectSpheres.length ? (
              <span data-slot="pjsph">
                {/* Matches prototype: dot₁ → title (+N) → dots for the remaining spheres */}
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

        <Segmented
          label="Show"
          value={showingNotes ? "notes" : "data"}
          onChange={(value) => setNotesView({ projectId, selected: value === "notes" })}
          options={[
            { value: "data", label: "Data" },
            { value: "notes", label: "Notes" },
          ]}
          className="project-notes-tabs"
        />
        {showingNotes ? (
          <ProjectNotesPanel projectId={project.id} />
        ) : (
          <>
            {project.vision.trim() ? (
              <VisionText
                text={project.vision}
                onOpenSettings={() => setEdit({ id: project.id })}
              />
            ) : (
              <button type="button" data-slot="pjaddv" onClick={() => setEdit({ id: project.id })}>
                <Icon name="plus" size={18} stroke={2} />
                Add vision
              </button>
            )}

            <div data-slot="pjstats">
              {(
                [
                  ["Spent", stats.min ? fmtMin(stats.min) : "--"],
                  ["Done", stats.done || "--"],
                  ["Habits", boardHabits.length ? String(boardHabits.length) : "--"],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <b>{v}</b>
                </div>
              ))}
            </div>

            <div data-slot="pjact">
              <Button
                variant="ghost"
                data-pjbtn="done"
                className={cn("pjbtn", PRESSED.done)}
                aria-pressed={cur === "done"}
                aria-label="Complete project"
                onClick={() => setStatus("done")}
              >
                {cur === "done" ? "Completed" : "Complete"}
              </Button>
              <Round
                data-pjbtn="frozen"
                className={cn("pjbtn shadow-none", PRESSED.frozen)}
                aria-pressed={cur === "frozen"}
                aria-label="Freeze"
                onClick={() => setStatus("frozen")}
              >
                <Icon name="statusFrozen" size={20} />
              </Round>
              <Round
                data-pjbtn="closed"
                className={cn("pjbtn shadow-none", PRESSED.closed)}
                aria-pressed={cur === "closed"}
                aria-label="Close project"
                onClick={() => setStatus("closed")}
              >
                <Icon name="statusClosed" size={20} />
              </Round>
              <Round
                data-pjbtn="cancelled"
                className={cn("pjbtn shadow-none", PRESSED.cancelled)}
                aria-pressed={cur === "cancelled"}
                aria-label="Cancel"
                onClick={() => setStatus("cancelled")}
              >
                <Icon name="statusCancelled" size={20} />
              </Round>
            </div>

            <MilestoneBar
              projectId={project.id}
              sphereColor={color}
              onAddMilestones={() => {
                setScrollToMilestones(true);
                setEdit({ id: project.id });
              }}
            />

            <div data-slot="pjsec" className="pjsec" data-sec="habits">
              <div className="parthead">
                <h2>
                  HABITS
                  {boardHabits.length ? <span className="count">{boardHabits.length}</span> : null}
                </h2>
                <Round
                  size="m"
                  aria-label="Add habit"
                  onClick={() =>
                    setHabitSheet({
                      mode: "new",
                      day: nowDay,
                      projectId,
                      sphereIds: project.sphereIds,
                      fromToday: false,
                    })
                  }
                >
                  <Icon name="plus" size={18} stroke={2} />
                </Round>
              </div>
              {habitsOnToday.length ? (
                <div data-slot="tasks" className="tasks">
                  {habitsOnToday.map((h) => (
                    <HabitCard
                      key={h.id}
                      habit={h}
                      day={nowDay}
                      marks={habitMarksById}
                      project={boardProject}
                      onOpen={() =>
                        void navigate({ to: "/habits/$habitId", params: { habitId: h.id } })
                      }
                      onTap={() => {
                        const res = actions.tapHabit(h, habitMarksById);
                        if (res.openMark) setHabitMark({ habit: h, day: nowDay });
                      }}
                      onMinus={(step) => actions.minusHabit(h, step, habitMarksById)}
                      onOpenMark={() => setHabitMark({ habit: h, day: nowDay })}
                    />
                  ))}
                </div>
              ) : (
                <AddButton
                  onClick={() =>
                    setHabitSheet({
                      mode: "new",
                      day: nowDay,
                      projectId,
                      sphereIds: project.sphereIds,
                      fromToday: false,
                    })
                  }
                >
                  Add habit
                </AddButton>
              )}
            </div>

            <div data-slot="pjsec" className="pjsec" data-sec="next">
              <div className="parthead">
                <h2>NEXT STEP</h2>
              </div>
              <div data-slot="pjslot" className={cn(buckets.next && "has")} id="pjSlot">
                {buckets.next ? card(buckets.next, true) : "Choose the next step"}
              </div>
            </div>

            {buckets.dated.length ? (
              <div data-slot="pjsec" className="pjsec" data-sec="dated">
                <div className="parthead">
                  <h2>
                    DATED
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
                    SOMEDAY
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
                  toast(`Cloud offline (${cloud.reason}) — nothing saved`);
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
              Add task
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
                    aria-label={doneOpen ? "Collapse" : "Expand"}
                    className="shadow-none"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDoneOpen((o) => !o);
                    }}
                  >
                    <Icon name={doneOpen ? "chevronUp" : "chevronDown"} size={16} stroke={2.2} />
                  </Round>
                  <h2>
                    COMPLETED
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
          </>
        )}
      </div>

      <ProjectEdit
        target={edit}
        onOpenChange={(o) => {
          if (!o) {
            setEdit(null);
            setScrollToMilestones(false);
          }
        }}
        projects={allProjects}
        spheres={spheres}
        defaultYear={project.year || currentYear()}
        scrollToMilestones={scrollToMilestones}
      />
      <TaskSheet target={sheet} onOpenChange={(o) => !o && setSheet(null)} />
      <HabitSheet target={habitSheet} onOpenChange={(o) => !o && setHabitSheet(null)} />
      <HabitMarkSheet
        target={habitMark}
        marks={habitMarksById}
        cloudOk={actions.cloud.ok}
        onOpenChange={(o) => !o && setHabitMark(null)}
        onSave={async (habitId, day, patch) => actions.setMark(habitId, day, patch)}
      />
    </section>
  );
}

/** doneAt is needed to sort completed tasks; BoardTask omits it, so mix it in here. */
function boardTasksWithDone(
  board: BoardTask[],
  rows: Row<"tasks">[] | undefined,
): (BoardTask & { doneAt?: Date | string | null })[] {
  const doneAt = new Map((rows ?? []).map((t) => [t.id, t.doneAt]));
  return board.map((t) => ({ ...t, doneAt: doneAt.get(t.id) ?? null }));
}

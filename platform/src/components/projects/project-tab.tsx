// "Project" tab: status card, vision, pinned note, next step, tasks, habits, two buttons.
// Target: docs/design-reference.md, "Project screen". Look: styles/project-screen.css.
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import { HabitDaySheet, type HabitDayTarget } from "~/components/habits/habit-day-sheet";
import { LinkedText, NotePhoto } from "~/components/projects/note-photo";
import { ProjectVision } from "~/components/projects/project-vision";
import { HabitSquare } from "~/components/today/habit-day-row";
import { TaskRow } from "~/components/today/task-row";
import { WeekDots } from "~/components/today/week-dots";
import { Button } from "~/components/ui/button";
import type { ProjectRow } from "~/data/collections";
import { useCollection } from "~/data/use-data";
import { useTodayActions } from "~/data/use-today-board";
import { type Day, dayOf, today } from "~/lib/dates";
import { dayMonth } from "~/lib/format";
import { habitDone, habitOnDay, projectHabits, type HabitMarkRecord } from "~/lib/habits";
import { notePhotoIds, type ProjectNote } from "~/lib/project-notes";
import { isEndedStatus, PROJECT_STATUSES, statusOf } from "~/lib/projects";
import { type BoardTask, habitRecord, toBoardHabit } from "~/lib/today-board";

export function ProjectTab({
  project,
  pinned,
  next,
  tasks,
  hasStages,
  onRestore,
  onVision,
  onEditNote,
  onOpenInHistory,
  onPhoto,
  onTask,
  onToggleTask,
  onStages,
  onNewTask,
}: {
  project: ProjectRow;
  pinned: ProjectNote | null;
  next: BoardTask | null;
  tasks: BoardTask[];
  hasStages: boolean;
  onRestore: () => void;
  onVision: (text: string) => void;
  onEditNote: (note: ProjectNote) => void;
  onOpenInHistory: (note: ProjectNote) => void;
  onPhoto: (src: string) => void;
  onTask: (task: BoardTask) => void;
  onToggleTask: (task: BoardTask) => void;
  onStages: () => void;
  onNewTask: () => void;
}) {
  const status = statusOf(project);
  const ended = isEndedStatus(status);
  const meta = PROJECT_STATUSES[status];
  const closed = project.closedAt ? dayMonth(dayOf(project.closedAt)) : "";
  const photo = pinned ? notePhotoIds(pinned)[0] : undefined;

  const row = (task: BoardTask) => (
    <TaskRow
      key={task.id}
      task={{ ...task, note: "" }}
      minutes={0}
      caption={{ name: "", part: "", color: "" }}
      end={null}
      dragOpen={task.status === "open"}
      onToggleDone={() => onToggleTask(task)}
      onOpen={() => onTask(task)}
    />
  );

  return (
    <div data-slot="pj-tab">
      {status === "active" ? null : (
        <div data-slot="pj-status" data-status={status}>
          <Icon name={meta.icon} size={17} stroke={1.9} />
          <span>{[meta.t, closed].filter(Boolean).join(" · ")}</span>
          <button type="button" onClick={onRestore}>
            {status === "frozen" ? "Resume" : "Restore"}
          </button>
        </div>
      )}

      {ended && !project.vision.trim() ? null : (
        <>
          <h2 data-slot="pj-label">Vision</h2>
          <ProjectVision key={project.id} text={project.vision} onSave={onVision} />
        </>
      )}

      {pinned ? (
        <>
          <h2 data-slot="pj-label">Pinned note</h2>
          <div data-slot="pj-card" data-pinned="">
            <p>
              <LinkedText text={pinned.text} />
            </p>
            {photo ? <NotePhoto key={photo} photoId={photo} onView={onPhoto} /> : null}
            <div data-slot="pj-acts">
              <button type="button" onClick={() => onEditNote(pinned)}>
                Edit
              </button>
              <button type="button" onClick={() => onOpenInHistory(pinned)}>
                Open in history ›
              </button>
            </div>
          </div>
        </>
      ) : null}

      {ended ? null : (
        <>
          <h2 data-slot="pj-label">Next step</h2>
          <div data-slot="pjslot" data-list="">
            {next ? row(next) : <p>Choose the next step</p>}
          </div>
        </>
      )}

      {tasks.length ? (
        <>
          <h2 data-slot="pj-label">Tasks</h2>
          <div data-slot="pj-tasks" data-list="">
            {tasks.map(row)}
          </div>
        </>
      ) : null}

      <ProjectHabits projectId={project.id} />

      {ended ? null : (
        <div data-slot="pj-foot">
          <Button variant="ghost" onClick={onStages}>
            {hasStages ? "Edit stages" : "+ Add stages"}
          </Button>
          <Button onClick={onNewTask}>+ Add task</Button>
        </div>
      )}
    </div>
  );
}

/** Habits of the project: the check of today and the seven days. On a day off the check is quiet. */
function ProjectHabits({ projectId }: { projectId: string }) {
  const habitsQ = useCollection("habits");
  const marksQ = useCollection("habitMarks");
  const nowDay: Day = today();
  const actions = useTodayActions(nowDay);
  const navigate = useNavigate();
  const [target, setTarget] = useState<HabitDayTarget>(null);

  const rows: HabitMarkRecord[] = marksQ.data ?? [];
  const marks = new Map(rows.map((m) => [m.id, m]));
  const habits = projectHabits(habitsQ.data ?? [], projectId).map((h) => ({
    ...toBoardHabit(h, nowDay),
    off: !habitOnDay(h, nowDay, rows),
  }));
  if (!habits.length) return null;

  return (
    <>
      <h2 data-slot="pj-label">Habits</h2>
      <div data-slot="pj-habits" data-list="">
        {habits.map((h) => {
          const title = h.title.trim() || "Untitled";
          const met = habitDone(habitRecord(h), nowDay, marks);
          return (
            <div
              key={h.id}
              data-slot="pj-habit"
              data-id={h.id}
              style={{ ["--hc" as string]: h.color }}
            >
              {h.habitKind === "yesno" ? (
                <HabitSquare on={met} off={h.off} onTap={() => actions.tapHabit(h, marks)} />
              ) : (
                <button
                  type="button"
                  data-slot="pj-habit-amount"
                  data-met={met ? "" : undefined}
                  disabled={h.off}
                  aria-label={`Enter the amount of “${title}”`}
                  onClick={() => setTarget({ habit: habitRecord(h), day: nowDay })}
                >
                  {h.icon ? (
                    <PickIcon name={h.icon} size={22} stroke={1.55} />
                  ) : (
                    <Icon name="repeat" size={22} stroke={1.55} />
                  )}
                </button>
              )}
              <button
                type="button"
                data-slot="pj-habit-open"
                onClick={() => void navigate({ to: "/habits/$habitId", params: { habitId: h.id } })}
              >
                <span>{title}</span>
                <WeekDots habit={habitRecord(h)} day={nowDay} marks={marks} />
              </button>
            </div>
          );
        })}
      </div>
      <HabitDaySheet
        target={target}
        marks={marks}
        onSave={actions.setMark}
        onOpenChange={(o) => !o && setTarget(null)}
      />
    </>
  );
}

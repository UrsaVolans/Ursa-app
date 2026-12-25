// Task sheet (#655): create and edit a task in place. Opened by a tap on a title, by "Edit" in
// Inbox and by "+ Add task" of a project.
// Parts: task-sheet-time, -when (date, repeat, part of day), -chips (spheres, project), -menu,
// -scope (one day or the series), repeat-picker; what is written: task-sheet-actions.ts.
// Look: styles/sheets.css.
import { SaveErrorStrip } from "~/components/ui/state";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { RepeatPicker } from "~/components/today/repeat-picker";
import {
  type SeriesRow,
  type TaskForm,
  useTaskSheetActions,
} from "~/components/today/task-sheet-actions";
import { ChipGroup, type ChipItem } from "~/components/today/task-sheet-chips";
import { TaskSheetMenu } from "~/components/today/task-sheet-menu";
import { KindSwitch, type TurnProps, useTurnInto } from "~/components/today/turn-into";
import { ScopeChoice } from "~/components/today/task-sheet-scope";
import { TimeSpent } from "~/components/today/task-sheet-time";
import { DateGroup, PartGroup } from "~/components/today/task-sheet-when";
import { useTimerPool } from "~/components/shell/timer";
import { GrowText } from "~/components/ui/field";
import { FormHead, SheetBody } from "~/components/ui/sheet";
import { SheetViews, useSheetGrow } from "~/components/ui/sheet-motion";
import type { Row } from "~/data/collections";
import { draftOf, useCloud, useCollection } from "~/data/use-data";
import { dayTimeQuery, taskSpheresQuery } from "~/data/use-today-board";
import { addDays, type Day, today, weekday } from "~/lib/dates";
import { dayShort } from "~/lib/format";
import {
  asksEditScope,
  movedRule,
  nextOccurrence,
  occurrenceAfter,
  retargetRule,
  sameRule,
} from "~/lib/repeat";
import { liveSpheres } from "~/lib/spheres";
import {
  changedFields,
  chipList,
  chipRow,
  rankProjects,
  rankSpheres,
  recentProjectIds,
  recentSphereIds,
  sheetProjects,
  spentOf,
  TASK_TITLE_MAX,
} from "~/lib/task-sheet";
import { partOfTime } from "~/lib/task-time";
import { partOf } from "~/lib/today-board";
import { type EntryKind, type EntrySeed, ruleWeekdays } from "~/lib/turn-into";

export type TaskSheetTarget =
  | null
  | {
      mode: "new";
      day: Day;
      projectId?: string | null;
      sphereIds?: string[];
      date?: Day | null;
    }
  | { mode: "edit"; taskId: string; day: Day };

export type TaskTarget = Exclude<TaskSheetTarget, null>;
type Target = TaskTarget;
type View = "form" | "repeat" | "scope";
/** What the choice between one day and the series is about. */
type Ask = "save" | "undate" | "delete";

/** Changes left by a pull down or a tap outside; laid over the task when it is opened again. */
const drafts = new Map<string, Partial<TaskForm>>();

const EMPTY: TaskForm = {
  title: "",
  note: "",
  part: "any",
  time: null,
  date: null,
  projectId: null,
  repeat: null,
  spheres: [],
  next: false,
  minutes: 0,
};

export function TaskSheetForm({
  target,
  turn,
  onClose,
}: {
  target: Target;
  turn: TurnProps;
  onClose: () => void;
}) {
  const { source } = turn;
  const tasksQ = useCollection("tasks");
  const projectsQ = useCollection("projects");
  const spheresQ = useCollection("spheres");
  const linksQ = useQuery(taskSpheresQuery);
  const cloud = useCloud(["tasks", "projects", "spheres"]);
  const pool = useTimerPool();
  const tasks = tasksQ.data ?? [];
  const allProjects = projectsQ.data ?? [];
  const now = today();
  const day = target.day;

  const found =
    target.mode === "edit"
      ? (tasks.find((t) => t.id === target.taskId && !t.deletedAt) ?? null)
      : null;
  // A deleted task stays in the form while the sheet slides away
  const [known, setKnown] = useState(found);
  if (found && found !== known) setKnown(found);
  const editing = found ?? known;
  // Existing repeating task: its date is series start, while the sheet opens on one occurrence (day).
  const series = editing?.repeat && editing.date ? (editing as SeriesRow) : null;

  const sphereIdsOf = (taskId: string) =>
    (linksQ.data ?? [])
      .filter((l) => l.taskId === taskId)
      .sort((a, b) => a.position - b.position)
      .map((l) => l.sphereId);

  // ── The form: the saved task with the changes of this sheet over it ──

  const base = savedForm(target, editing, series, sphereIdsOf, allProjects, turn.seed);
  const draftKey = source
    ? null // Not kept: the entry it comes from is still what it was
    : target.mode === "new"
      ? `new:${target.projectId ?? ""}`
      : `edit:${target.taskId}${series ? `:${day}` : ""}`;
  const [changes, setChanges] = useState<Partial<TaskForm>>(
    () => (draftKey && drafts.get(draftKey)) || {},
  );
  const form: TaskForm = { ...base, ...changes };
  const set = (patch: Partial<TaskForm>) =>
    setChanges((was) => changedFields(base, { ...base, ...was, ...patch }));

  const finished = useRef(false);
  useEffect(() => {
    if (!draftKey) return;
    if (finished.current || !Object.keys(changes).length) drafts.delete(draftKey);
    else drafts.set(draftKey, changes);
  }, [draftKey, changes]);
  /** Saved, cancelled or deleted: nothing is kept for the next opening */
  const finish = () => {
    finished.current = true;
    if (draftKey) drafts.delete(draftKey);
    source?.forget();
    onClose();
  };

  // ── Views and the parts that open in place ──

  const [view, setView] = useState<View>("form");
  const [ask, setAsk] = useState<Ask>("save");
  const [timeOpen, setTimeOpen] = useState(false);
  const [month, setMonth] = useState(0); // Weeks of the open month; 0 = closed
  const [allSpheres, setAllSpheres] = useState(false);
  const [allProjectsOpen, setAllProjectsOpen] = useState(false);
  const body = useRef<HTMLDivElement>(null);

  // ── Time of the day ──

  const session = editing
    ? (pool.sessions.find((s) => s.kind === "task" && s.id === editing.id) ?? null)
    : null;
  const ownDay = series ? day : editing?.date || day;
  // The clock writes to the day it was started on; nothing is spent on a day that has not come
  const spentDay = session?.day ?? (ownDay > now ? now : ownDay);
  // Cache from Project or Inbox may lack the minutes of this day: no edits until they are loaded (#335)
  const timeQ = useQuery({ ...dayTimeQuery(spentDay), enabled: !!editing });
  const savedMinutes = editing ? spentOf(timeQ.data, editing.id) : 0;
  const minutes = Math.max(0, savedMinutes + form.minutes);

  // ── Spheres and projects ──

  const live = liveSpheres(spheresQ.data ?? []);
  const spheres = new Map<string, ChipItem>(
    live.map((s) => [s.id, { id: s.id, title: s.title, color: s.color }]),
  );
  const projects = new Map<string, ChipItem>(
    sheetProjects(allProjects, form.projectId, now)
      .map((p) => ({ id: p.id, title: p.title.trim() || "Untitled" }))
      .sort((a, b) => a.title.localeCompare(b.title))
      .map((p) => [p.id, p]),
  );
  const spheresOf = (projectId: string) =>
    (allProjects.find((p) => p.id === projectId)?.sphereIds ?? []).filter((id) => spheres.has(id));
  const chosenSpheres = form.spheres.filter((id) => spheres.has(id));
  const chosenProject = form.projectId && projects.has(form.projectId) ? [form.projectId] : [];

  // Rows before the last change, so that chips keep their places; a closed full list starts anew
  const [rows, setRows] = useState<{ spheres: string[]; projects: string[] }>({
    spheres: [],
    projects: [],
  });
  const sphereRow = chipRow({
    ranked: rankSpheres(
      [...spheres.keys()],
      recentSphereIds(tasks, sphereIdsOf),
      form.projectId ? spheresOf(form.projectId) : [],
    ),
    selected: chosenSpheres,
    shown: rows.spheres,
  });
  const projectRow = chipRow({
    ranked: rankProjects(
      [...projects.keys()],
      recentProjectIds(tasks),
      new Set(chosenSpheres),
      spheresOf,
    ),
    selected: chosenProject,
    shown: rows.projects,
  });
  // The order of an open full list is the one it was opened with
  const [lists, setLists] = useState<{ spheres: string[]; projects: string[] }>({
    spheres: [],
    projects: [],
  });
  const keepRows = () => setRows({ spheres: sphereRow, projects: projectRow });

  const toggleSphere = (id: string) => {
    keepRows();
    const has = form.spheres.includes(id);
    set({ spheres: has ? form.spheres.filter((x) => x !== id) : [...form.spheres, id] });
  };
  /** A chosen project adds its spheres; a cleared one leaves them. */
  const toggleProject = (id: string) => {
    keepRows();
    if (form.projectId === id) return set({ projectId: null, next: false });
    set({
      projectId: id,
      spheres: [...new Set([...form.spheres, ...spheresOf(id)])],
      next: id === base.projectId && base.next,
    });
  };

  // ── Date and repeat ──

  /** A simple "as on this day" repeat moves with the date (#336); a series keeps its rule. */
  const setDate = (date: Day | null) =>
    set({
      date,
      ...(date ? {} : { time: null }),
      repeat: series ? form.repeat : date ? retargetRule(form.repeat, form.date, date) : null,
    });
  /** The time chooses the part of the day; a task without a date gets today (#665). */
  const setTime = (time: string) => {
    if (!form.date) setDate(now);
    set({ time, part: partOfTime(time) });
  };
  const moved = !!series && form.date !== null && form.date !== day;
  // The repeat settings show the rule as it would be from the new day on
  const shownRule =
    moved && sameRule(form.repeat, series.repeat)
      ? movedRule(series.repeat, series.date, day, form.date!)
      : form.repeat;

  const { busy, saveFailed, edit, onSave, onUndate, onDelete } = useTaskSheetActions({
    editing,
    series,
    day,
    now,
    form,
    base,
    spentDay,
    tasks,
    cloud,
    turnInto: useTurnInto(source),
    onDone: finish,
  });
  /** Another kind of entry takes what this form holds; the task itself is not touched yet. */
  const turnTo = (kind: EntryKind) => {
    const seed: EntrySeed = {
      title: form.title.trim(),
      note: form.note,
      part: form.part,
      spheres: chosenSpheres,
      projectId: form.projectId,
      weekdays: source
        ? (turn.seed?.weekdays ?? null)
        : ruleWeekdays(form.repeat, weekday(series?.date ?? form.date ?? day)),
    };
    turn.onTurn(
      kind,
      seed,
      source ??
        (editing && {
          kind: "task",
          entry: { coll: "tasks", record: draftOf<"tasks">(editing) },
          knownUpdatedAt: editing.updatedAt,
          forget: () => void (draftKey && drafts.delete(draftKey)),
        }),
    );
  };

  const choose = (what: Ask) => {
    setAsk(what);
    setView("scope");
  };
  const canSave = !!form.title.trim() && !busy;
  const save = () => {
    if (!canSave) return;
    const asks =
      !!series &&
      !!edit?.changed &&
      sameRule(edit.rule, series.repeat) &&
      asksEditScope(series, day);
    if (asks) choose("save");
    else void onSave();
  };
  const undate = () => {
    if (!series) return setDate(null);
    if (asksEditScope(series, day)) choose("undate");
    else void onUndate("future");
  };

  // Focus title once when opening a new sheet (#273)
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const isNew = target.mode === "new";
  useEffect(() => {
    if (!isNew || source) return;
    const t = window.setTimeout(() => titleRef.current?.focus(), 320);
    return () => window.clearTimeout(t);
  }, [isNew, source]);

  useSheetGrow(
    body,
    [
      view,
      timeOpen && !session,
      !!session,
      month,
      !!form.repeat,
      allSpheres,
      allProjectsOpen,
    ].join(),
  );

  const title = form.title.trim() || editing?.title || "";
  const inProject = !!form.projectId;

  const content = (name: View) => {
    if (name === "repeat") {
      return (
        <RepeatPicker
          value={shownRule}
          day={form.date ?? day}
          onCancel={() => setView("form")}
          onApply={(rule) => {
            set({ repeat: moved && sameRule(rule, shownRule) ? form.repeat : rule });
            setView("form");
          }}
        />
      );
    }
    if (name === "scope" && series) {
      return (
        <ScopeChoice
          {...scopeText({ ask, title, series, day, to: form.date ?? day, inProject })}
          busy={busy}
          onBack={() => setView("form")}
          onPick={(scope) => {
            if (ask === "save") void onSave(scope);
            else if (ask === "undate") void onUndate(scope);
            else onDelete(scope);
          }}
        />
      );
    }
    return (
      <>
        <FormHead
          title={
            isNew && !source ? (
              "New task"
            ) : (
              <KindSwitch kind="task" timing={!!session} onKind={turnTo} />
            )
          }
          onCancel={finish}
          onSave={save}
          disabled={!canSave}
        >
          {editing ? (
            <TaskSheetMenu
              title={title}
              next={inProject && editing.status === "open" ? form.next : null}
              repeats={!!series && asksEditScope(series, day)}
              dated={!!form.date}
              inProject={inProject}
              timing={!!session}
              onNext={() => set({ next: !form.next })}
              onRepeat={() => setView("repeat")}
              onUndate={undate}
              onDelete={() =>
                series && asksEditScope(series, day) ? choose("delete") : onDelete()
              }
            />
          ) : null}
        </FormHead>
        <SheetBody className="pt-0">
          {saveFailed ? <SaveErrorStrip /> : null}
          <GrowText
            ref={titleRef}
            className="ts-title"
            placeholder="What needs doing?"
            aria-label="Title"
            maxLength={TASK_TITLE_MAX}
            autoComplete="off"
            enterKeyHint="done"
            value={form.title}
            onChange={(e) => set({ title: e.target.value.replace(/\n/g, " ") })}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              save();
            }}
          />
          <GrowText
            className="ts-note"
            placeholder="Add a note"
            aria-label="Note"
            value={form.note}
            onChange={(e) => set({ note: e.target.value })}
          />

          {editing ? (
            <TimeSpent
              item={{
                kind: "task",
                id: editing.id,
                title: editing.title.trim() || "Untitled",
                color: spheres.get(chosenSpheres[0] ?? "")?.color ?? "",
                day: now,
              }}
              session={session}
              minutes={minutes}
              ready={timeQ.data !== undefined}
              failed={timeQ.isError}
              open={timeOpen}
              onToggle={() => setTimeOpen((o) => !o)}
              onMinutes={(m) => set({ minutes: m - savedMinutes })}
            />
          ) : null}

          <DateGroup
            date={form.date}
            now={now}
            repeat={form.repeat}
            repeatStart={series ? series.date : (form.date ?? day)}
            monthOpen={month > 0}
            onDate={(d) => {
              setDate(d);
              setMonth(0);
            }}
            onMonth={() => setMonth((n) => (n ? 0 : 1))}
            onRows={setMonth}
            onRepeat={() => setView("repeat")}
          />
          <PartGroup
            part={form.part}
            time={form.time}
            onPart={(part) => set({ part, time: null })}
            onTime={setTime}
          />

          <ChipGroup
            name="Spheres"
            title="Spheres"
            items={spheres}
            ids={allSpheres ? lists.spheres : sphereRow}
            chosen={form.spheres}
            open={allSpheres}
            onToggle={toggleSphere}
            onOpen={() => {
              if (allSpheres) setRows((r) => ({ ...r, spheres: [] }));
              else setLists((l) => ({ ...l, spheres: chipList([...spheres.keys()], sphereRow) }));
              setAllSpheres((o) => !o);
            }}
          />
          <ChipGroup
            name="Project"
            title={!inProject ? "Project · None" : form.next ? "Project · Next step" : "Project"}
            items={projects}
            ids={allProjectsOpen ? lists.projects : projectRow}
            chosen={chosenProject}
            open={allProjectsOpen}
            onToggle={toggleProject}
            onOpen={() => {
              if (allProjectsOpen) setRows((r) => ({ ...r, projects: [] }));
              else
                setLists((l) => ({ ...l, projects: chipList([...projects.keys()], projectRow) }));
              setAllProjectsOpen((o) => !o);
            }}
          />
        </SheetBody>
      </>
    );
  };

  return (
    <div ref={body} data-slot="task-ed" className="flex min-h-0 flex-1 flex-col">
      <SheetViews view={view}>{content}</SheetViews>
    </div>
  );
}

/** The task as it is saved, or an empty one with what the opener has chosen. */
function savedForm(
  target: Target,
  editing: Row<"tasks"> | null,
  series: SeriesRow | null,
  sphereIdsOf: (taskId: string) => string[],
  projects: readonly Row<"projects">[],
  seed?: EntrySeed,
): TaskForm {
  if (!editing) {
    if (target.mode === "edit") return EMPTY;
    return {
      ...EMPTY,
      date: target.date ?? null,
      projectId: target.projectId ?? null,
      spheres: target.sphereIds ?? [],
      ...(seed
        ? {
            title: seed.title,
            note: seed.note,
            part: seed.part,
            projectId: seed.projectId,
            spheres: seed.spheres,
          }
        : {}),
    };
  }
  const project = projects.find((p) => p.id === editing.projectId);
  return {
    title: editing.title,
    note: editing.note,
    part: partOf(editing),
    time: editing.time,
    date: series ? target.day : editing.date,
    projectId: editing.projectId,
    repeat: editing.repeat ?? null,
    spheres: sphereIdsOf(editing.id),
    next: project?.nextTaskId === editing.id,
    minutes: 0,
  };
}

/** Words of the choice: what changes and where the series goes on. */
function scopeText({
  ask,
  title,
  series,
  day,
  to,
  inProject,
}: {
  ask: Ask;
  title: string;
  series: SeriesRow;
  day: Day;
  to: Day;
  inProject: boolean;
}) {
  const next = (d: Day | null) => (d ? `Next · ${dayShort(d)}` : "No later dates");
  const once = next(occurrenceAfter(series, day));
  const what = `${title} · ${dayShort(day)}`;
  if (ask === "undate") {
    return {
      title: inProject ? "Remove date" : "Move to Inbox",
      what,
      once,
      future: "End the series. Keep one undated task.",
    };
  }
  if (ask === "delete") {
    return { title: "Delete task", what, once, future: "End the series. Earlier days stay." };
  }
  const rule = movedRule(series.repeat, series.date, day, to);
  return {
    title: "Save changes",
    what: title,
    move: to === day ? null : `${dayShort(day)} → ${dayShort(to)}`,
    once,
    future: to === day ? once : next(nextOccurrence(rule, to, addDays(to, 1))),
  };
}

// Task sheet (#taskEd) — create and edit tasks (P5.5 / #193).
// Based on prototype "С датой" (Pick date) calendar uses showPicker (#94).
// Repeat (#84): "Повторять" (Repeat) in "…"; editing a series affects future occurrences only (src/lib/repeat.ts).
// Split modules (#330): actions in task-sheet-actions.ts, persistence in lib/task-save.ts,
// form sections in task-sheet-time / task-sheet-when / task-sheet-spheres.
import { useQuery } from "@tanstack/react-query";
import { Dialog } from "radix-ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Button, Round } from "~/components/ui/button";
import { Input, Textarea } from "~/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { Segmented } from "~/components/ui/segmented";
import { CREATE_KINDS } from "~/components/today/day-logs";
import { SheetFrame } from "~/components/ui/sheet";
import { RepeatPicker } from "~/components/today/repeat-picker";
import { type SeriesRow, useTaskSheetActions } from "~/components/today/task-sheet-actions";
import { ProjectBlock, SpheresBlock } from "~/components/today/task-sheet-spheres";
import { TimeChips, TimeFields } from "~/components/today/task-sheet-time";
import { WhenBlock } from "~/components/today/task-sheet-when";
import { listProjectSphereLinks } from "~/data/today-data";
import { RELOAD_MS, useCloud, useCollection } from "~/data/use-data";
import { dayTimeQuery, taskSpheresQuery } from "~/data/use-today-board";
import { type Day, today } from "~/lib/dates";
import { linkAutoTitle, linksInText } from "~/lib/links";
import { liveSpheres } from "~/lib/spheres";
import { type RepeatRule, retargetRule } from "~/lib/repeat";
import {
  dateForWhen,
  orderSheetSpheres,
  recentSphereIds,
  sheetProjects,
  spentOf,
  visibleSheetSpheres,
  whenKeyOf,
  type WhenKey,
} from "~/lib/task-sheet";
import type { PartKey } from "~/lib/today-board";

export type TaskSheetTarget =
  | null
  | {
      mode: "new";
      day: Day;
      part?: PartKey;
      sphereIds?: string[];
      projectId?: string | null;
      /** Create task directly in "Сейчас" (now mode, "+" on a block). */
      now?: boolean;
      /** null = "когда-нибудь" (from Inbox). */
      date?: Day | null;
      from?: "inbox";
      /** Text carried over from another sheet when switching to "Дело" (Task, #338). */
      title?: string;
      note?: string;
    }
  | { mode: "edit"; taskId: string; day: Day; from?: "inbox" };

export type TaskSheetSaveInfo = {
  from?: "inbox";
  editing: boolean;
  /** After saving: keep in Inbox / Someday? */
  stillInInbox: boolean;
};

export type TaskSheetHabitSwitch = {
  title: string;
  part: PartKey;
  sphereIds: string[];
  projectId: string | null;
};

const projectSpheresQuery = {
  queryKey: ["project-spheres"] as const,
  queryFn: ({ signal }: { signal: AbortSignal }) =>
    listProjectSphereLinks({
      signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    }),
  staleTime: RELOAD_MS,
  refetchOnWindowFocus: true,
  retry: false,
};

export function TaskSheet({
  target,
  onOpenChange,
  onSaved,
  onOpenHabit,
  onOpenNote,
}: {
  target: TaskSheetTarget;
  onOpenChange: (open: boolean) => void;
  /** After marking "Готово" (Done) — to allow restoring to Inbox (#195). */
  onSaved?: (info: TaskSheetSaveInfo) => void;
  /** "Дело / Привычка" (Task / Habit) switcher when creating from Today (P5.12). */
  onOpenHabit?: (preset: TaskSheetHabitSwitch) => void;
  /** Third "Заметка" (Note) option in the same switcher (#48). */
  onOpenNote?: (preset: TaskSheetHabitSwitch) => void;
}) {
  const open = target !== null;
  const formKey =
    target === null
      ? "closed"
      : target.mode === "new"
        ? `new:${target.day}:${target.part ?? "any"}:${target.date === null ? "none" : ""}:${(target.sphereIds ?? []).join(",")}:${target.projectId ?? ""}:${target.now ? "1" : "0"}:${target.from ?? ""}`
        : `edit:${target.taskId}:${target.from ?? ""}`;

  return (
    <SheetFrame open={open} onOpenChange={onOpenChange}>
      {open && target ? (
        <TaskSheetForm
          key={formKey}
          target={target}
          onClose={() => onOpenChange(false)}
          onSaved={onSaved}
          onOpenHabit={onOpenHabit}
          onOpenNote={onOpenNote}
        />
      ) : null}
    </SheetFrame>
  );
}

function TaskSheetForm({
  target,
  onClose,
  onSaved,
  onOpenHabit,
  onOpenNote,
}: {
  target: Exclude<TaskSheetTarget, null>;
  onClose: () => void;
  onSaved?: (info: TaskSheetSaveInfo) => void;
  onOpenHabit?: (preset: TaskSheetHabitSwitch) => void;
  /** Third "Заметка" (Note) option in the same switcher (#48). */
  onOpenNote?: (preset: TaskSheetHabitSwitch) => void;
}) {
  const tasksQ = useCollection("tasks");
  const projectsQ = useCollection("projects");
  const spheresQ = useCollection("spheres");
  const linksQ = useQuery(taskSpheresQuery);
  const projLinksQ = useQuery(projectSpheresQuery);
  const cloud = useCloud(["tasks", "projects", "spheres"]);
  const day = target.day;

  const editing =
    target.mode === "edit"
      ? (tasksQ.data ?? []).find((t) => t.id === target.taskId && !t.deletedAt)
      : null;

  const sphereIdsOf = (taskId: string) =>
    (linksQ.data ?? [])
      .filter((l) => l.taskId === taskId)
      .sort((a, b) => a.position - b.position)
      .map((l) => l.sphereId);

  const live = liveSpheres(spheresQ.data ?? []);
  const liveIds = live.map((s) => s.id);
  const sphereById = new Map(live.map((s) => [s.id, s]));

  const initialSelected =
    editing != null
      ? sphereIdsOf(editing.id).filter((id) => sphereById.has(id))
      : (target.mode === "new" ? (target.sphereIds ?? []) : []).filter((id) => sphereById.has(id));

  const recentFromTasks = recentSphereIds(tasksQ.data ?? [], sphereIdsOf);

  const ordered0 = orderSheetSpheres(liveIds, new Set(initialSelected), recentFromTasks);

  const [kind, setKind] = useState<"task" | "habit">("task");
  const [title, setTitle] = useState(
    editing?.title ?? (target.mode === "new" ? (target.title ?? "") : ""),
  );
  const [note, setNote] = useState(
    editing?.note ?? (target.mode === "new" ? (target.note ?? "") : ""),
  );
  const [part, setPart] = useState<PartKey>(
    (editing?.dayPart as PartKey | undefined) ||
      (target.mode === "new" ? target.part : undefined) ||
      "any",
  );
  const [date, setDate] = useState<Day | null>(() => {
    if (editing) return editing.date;
    if (target.mode === "new" && "date" in target && target.date !== undefined) return target.date;
    return day;
  });
  const [grow, setGrow] = useState<string | null>(null);
  const [spheres, setSpheres] = useState(() => new Set(initialSelected));
  const [softSphere, setSoftSphere] = useState<string | null>(
    target.mode === "new" && initialSelected.length === 1 ? initialSelected[0]! : null,
  );
  const [projectId, setProjectId] = useState<string | null>(
    editing?.projectId ?? (target.mode === "new" ? (target.projectId ?? null) : null),
  );
  const [allSpheres, setAllSpheres] = useState(false);
  const [shown, setShown] = useState(() => ordered0.shown);
  const [order, setOrder] = useState(() => ordered0.order);
  const [timeOpen, setTimeOpen] = useState(false);
  const [repeat, setRepeat] = useState<RepeatRule | null>(editing?.repeat ?? null);
  const [view, setView] = useState<"form" | "repeat">("form");
  // Existing repeating task: its date is series start, while sheet opens on one occurrence (day).
  const series = editing?.repeat && editing.date ? (editing as SeriesRow) : null;

  const spentDay = (series ? day : editing?.date || date || day) as Day;
  // Minutes for this day: cache from Project or Inbox may lack them, so fetch first and
  // disable time edits until loaded — otherwise "+15м" would overwrite already recorded time (#335).
  const timeQ = useQuery({ ...dayTimeQuery(spentDay), enabled: !!editing });
  const timeReady = !editing || timeQ.data !== undefined;
  const baseSpent = editing ? spentOf(timeQ.data, editing.id) : 0;
  const [delta, setDelta] = useState(0);
  const spent = Math.max(0, baseSpent + delta);

  // Focus title once when opening a new sheet (#273). Passing an inline ref callback created
  // a new function per render, re-focusing the title on every keystroke in the note.
  const titleRef = useRef<HTMLInputElement>(null);
  const isNew = !editing;
  useEffect(() => {
    if (!isNew) return;
    const t = window.setTimeout(() => titleRef.current?.focus(), 320);
    return () => window.clearTimeout(t);
  }, [isNew]);

  const now = today();
  const when = whenKeyOf(date, now);
  // "Дело / Привычка" switcher appears only from "+" on Today, never Inbox (#80), where onOpenHabit opens it.
  // No switcher on the project screen either — "Привычка" would have nowhere to navigate there.
  const showKind = !editing && target.from !== "inbox" && !!onOpenHabit;

  const projects = useMemo(
    () => sheetProjects(projectsQ.data ?? [], projectId, day),
    [projectsQ.data, projectId, day],
  );

  const projectSphereIds = (pid: string) =>
    (projLinksQ.data ?? [])
      .filter((l) => l.projectId === pid)
      .sort((a, b) => a.position - b.position)
      .map((l) => l.sphereId);

  const visible = visibleSheetSpheres(liveIds, spheres, shown, allSpheres, order);
  const noteLinks = linksInText(note);
  const project = projectId
    ? (projectsQ.data ?? []).find((p) => p.id === projectId && !p.deletedAt)
    : null;
  const isNextStep = !!(editing && project && project.nextTaskId === editing.id);
  const canSetNext = !!editing && editing.status === "open" && !!project && cloud.ok;

  const { busy, onSave, onTomorrow, onDelete, onNextStep } = useTaskSheetActions({
    target,
    editing,
    series,
    day,
    now,
    form: { title: title.trim(), note, part, date, projectId, repeat },
    spheres,
    initialSelected,
    delta,
    spentDay,
    tasks: tasksQ.data ?? [],
    projects: projectsQ.data ?? [],
    live,
    sphereIdsOf,
    cloud,
    project,
    isNextStep,
    onClose,
    onSaved,
  });

  /** New date: simple "as this day" repeat moves along with it (#336). */
  const changeDate = (next: Day | null) => {
    if (!series) setRepeat((rule) => retargetRule(rule, date, next));
    setDate(next);
  };

  const setWhen = (key: Exclude<WhenKey, "custom">) => {
    changeDate(dateForWhen(key, now));
    setGrow(key);
  };

  const toggleSphere = (id: string) => {
    setSpheres((prev) => {
      const next = new Set(prev);
      if (softSphere && id !== softSphere && next.size === 1 && next.has(softSphere)) {
        next.clear();
      }
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setSoftSphere(null);
  };

  /** Project selected: its spheres are added to the active chips. "" = "Без проекта" (No project). */
  const pickProject = (v: string) => {
    if (!v) {
      setProjectId(null);
      return;
    }
    setProjectId(v);
    const ids = projectSphereIds(v).filter((id) => sphereById.has(id));
    if (ids.length) {
      setSpheres((prev) => new Set([...prev, ...ids]));
      setSoftSphere(null);
    }
  };

  if (view === "repeat") {
    return (
      <>
        <Dialog.Title data-slot="sheet-title-hidden">Repeat</Dialog.Title>
        <RepeatPicker
          value={repeat}
          day={series ? day : (date ?? day)}
          onDone={(rule) => {
            setRepeat(rule);
            if (rule && !date) setDate(day);
            setView("form");
          }}
        />
      </>
    );
  }

  return (
    <div data-slot="task-ed">
      <div className="mb-sp-7 flex items-center gap-sp-4">
        <Dialog.Title asChild>
          <h3 data-grab className="m-0 flex-1 text-h2 font-bold tracking-[-0.015em]">
            {editing ? "Task" : "New task"}
          </h3>
        </Dialog.Title>
        <button
          type="button"
          data-slot="inbox-chip"
          aria-label="To Inbox"
          aria-pressed={!spheres.size && !projectId}
          onClick={() => {
            setSpheres(new Set());
            setProjectId(null);
            setSoftSphere(null);
          }}
        >
          <Icon name="inbox" size={18} />
        </button>
        {editing ? (
          <Menu>
            <MenuTrigger asChild>
              <Round size="sm" aria-label="More" aria-haspopup="menu">
                <Icon name="more" size={20} />
              </Round>
            </MenuTrigger>
            <MenuContent label="More" size="s" align="end">
              {canSetNext ? (
                <MenuItem onSelect={() => onNextStep()}>
                  <Icon name="flag" size={20} />
                  <span>{isNextStep ? "Remove from next step" : "Make next step"}</span>
                </MenuItem>
              ) : null}
              <MenuItem onSelect={() => setView("repeat")}>
                <Icon name="repeat" size={20} />
                <span>Repeat</span>
              </MenuItem>
              {!series || day <= now ? (
                <MenuItem onSelect={() => void onTomorrow()}>
                  <Icon name="tomorrow" size={20} />
                  <span>{series ? "Move this occurrence to tomorrow" : "Move to tomorrow"}</span>
                </MenuItem>
              ) : null}
              <MenuItem danger onSelect={() => void onDelete()}>
                <Icon name="trash" size={20} />
                <span>Delete</span>
              </MenuItem>
            </MenuContent>
          </Menu>
        ) : null}
        <Button
          type="button"
          className="min-h-btn-m w-auto bg-sel px-sp-7 text-sel-ink"
          disabled={busy}
          onClick={() => void onSave()}
        >
          Done
        </Button>
        <Dialog.Close asChild>
          <Round aria-label="Close">
            <Icon name="close" size={18} stroke={2} />
          </Round>
        </Dialog.Close>
      </div>

      {showKind ? (
        <div className="mb-sp-7" data-slot="kindsw">
          <Segmented
            label="What to create"
            value={kind}
            onChange={(v) => {
              const preset = { title: title.trim(), part, sphereIds: [...spheres], projectId };
              if (v === "habit") onOpenHabit?.(preset);
              else if (v === "note") onOpenNote?.(preset);
              else setKind(v);
            }}
            // "Заметка" (Note) appears only where there is a handler to open it (from "+" on Today).
            options={onOpenNote ? CREATE_KINDS : CREATE_KINDS.filter((k) => k.value !== "note")}
          />
        </div>
      ) : null}

      {editing ? (
        <div data-slot="tbar" className="relative mb-sp-6 flex flex-wrap items-center gap-sp-3">
          <TimeChips
            spent={spent}
            baseSpent={baseSpent}
            ready={timeReady}
            failed={timeQ.isError}
            open={timeOpen}
            onToggle={() => setTimeOpen((o) => !o)}
            setDelta={setDelta}
          />
        </div>
      ) : null}

      {editing && timeOpen && timeReady ? (
        <TimeFields spent={spent} baseSpent={baseSpent} setDelta={setDelta} />
      ) : null}

      <Input
        ref={titleRef}
        placeholder="What to do?"
        maxLength={200}
        autoComplete="off"
        enterKeyHint="done"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void onSave();
          }
        }}
      />
      <Textarea
        placeholder="Note — link, details…"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {noteLinks.length ? (
        <div data-slot="notelinks" className="mb-sp-4 flex flex-wrap gap-sp-4">
          {noteLinks.map((url) => (
            <a
              key={url.href}
              href={url.href}
              className="inline-flex min-h-btn-m items-center rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold text-ink no-underline"
              target={url.protocol === "obsidian:" ? undefined : "_blank"}
              rel="noopener noreferrer"
              title={url.href}
            >
              {linkAutoTitle(url)}
            </a>
          ))}
        </div>
      ) : null}

      <WhenBlock
        repeat={repeat}
        repeatStart={series ? series.date : (date ?? day)}
        inSeries={!!series}
        when={when}
        date={date}
        part={part}
        grow={grow}
        onWhen={setWhen}
        onDate={(next) => {
          changeDate(next);
          setGrow("custom");
        }}
        onPart={(k) => {
          setPart(k);
          setGrow(k);
        }}
        onRepeat={() => setView("repeat")}
      />

      <SpheresBlock
        visible={visible}
        sphereById={sphereById}
        selected={spheres}
        liveIds={liveIds}
        shown={shown}
        allOpen={allSpheres}
        onToggle={toggleSphere}
        onShowAll={() => setAllSpheres(true)}
        onCollapse={() => {
          const next = orderSheetSpheres(liveIds, spheres, recentFromTasks);
          setShown(next.shown);
          setOrder(next.order);
          setAllSpheres(false);
        }}
      />

      <ProjectBlock
        project={project}
        projectId={projectId}
        projects={projects}
        sphereById={sphereById}
        projectSphereIds={projectSphereIds}
        onChange={pickProject}
      />
    </div>
  );
}

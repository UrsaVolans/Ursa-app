// Habit create/edit sheet (#461): aligned with TaskSheet and Theme D Night Glass.
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import { IconPick } from "~/components/icons/icon-pick";
import { CREATE_KINDS } from "~/components/today/day-logs";
import { SpheresBlock } from "~/components/today/task-sheet-spheres";
import { Button, Round } from "~/components/ui/button";
import { confirm } from "~/components/ui/confirm";
import { Input } from "~/components/ui/field";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "~/components/ui/menu";
import { Segmented } from "~/components/ui/segmented";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import type { Draft } from "~/data/collections";
import { saveRecordFn } from "~/data/server-fns";
import {
  CONFLICT_TEXT,
  collectionQuery,
  errorCode,
  useCloud,
  useCollection,
  useRecords,
} from "~/data/use-data";
import type { Day } from "~/lib/dates";
import { today } from "~/lib/dates";
import { WEEKDAYS_SHORT } from "~/lib/format";
import {
  HABIT_DIRS,
  HABIT_GOALS,
  HABIT_KINDS,
  HABIT_STEPS,
  habitArchiveFields,
  habitStartToSave,
  habitStep,
  habitWeekdaysSummary,
  liveHabits,
  nextHabitColor,
  type HabitDir,
  type HabitKind,
} from "~/lib/habits";
import { newId } from "~/lib/id";
import { SPHERE_COLORS, liveSpheres } from "~/lib/spheres";
import {
  PART_KEYS,
  PART_NAMES,
  orderSheetSpheres,
  recentSphereIds,
  sheetProjects,
  visibleSheetSpheres,
} from "~/lib/task-sheet";
import type { PartKey } from "~/lib/today-board";
import { cn } from "~/lib/utils";

const SEC_LABEL = "mt-sp-7 mb-sp-3 text-small text-ink2";

export type HabitSheetTarget =
  | null
  | {
      mode: "new";
      day: Day;
      part?: PartKey;
      sphereIds?: string[];
      projectId?: string | null;
      title?: string;
      /** True when opened from "+" on Today (shows Task / Habit / Note switcher). */
      fromToday?: boolean;
    }
  | { mode: "edit"; habitId: string; day: Day };

export function HabitSheet({
  target,
  onOpenChange,
  onSwitchToTask,
  onSwitchToNote,
  onSaved,
}: {
  target: HabitSheetTarget;
  onOpenChange: (open: boolean) => void;
  /** Switch from Habit to Task while creating from Today. */
  onSwitchToTask?: (preset: {
    title: string;
    part: PartKey;
    sphereIds: string[];
    projectId: string | null;
  }) => void;
  /** Switch from Habit to Note while creating from Today (#48). */
  onSwitchToNote?: (preset: {
    title: string;
    part: PartKey;
    sphereIds: string[];
    projectId: string | null;
  }) => void;
  onSaved?: () => void;
}) {
  const open = !!target;
  if (!target) {
    return (
      <Sheet open={false} onOpenChange={onOpenChange} title="Habit">
        {null}
      </Sheet>
    );
  }
  const formKey =
    target.mode === "edit"
      ? `edit:${target.habitId}`
      : `new:${target.day}:${target.part ?? "any"}:${target.projectId ?? ""}`;
  return (
    <HabitSheetBody
      key={formKey}
      target={target}
      open={open}
      onOpenChange={onOpenChange}
      onSwitchToTask={onSwitchToTask}
      onSwitchToNote={onSwitchToNote}
      onSaved={onSaved}
    />
  );
}

function HabitSheetBody({
  target,
  open,
  onOpenChange,
  onSwitchToTask,
  onSwitchToNote,
  onSaved,
}: {
  target: NonNullable<HabitSheetTarget>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSwitchToTask?: (preset: {
    title: string;
    part: PartKey;
    sphereIds: string[];
    projectId: string | null;
  }) => void;
  onSwitchToNote?: (preset: {
    title: string;
    part: PartKey;
    sphereIds: string[];
    projectId: string | null;
  }) => void;
  onSaved?: () => void;
}) {
  const qc = useQueryClient();
  const habitsQ = useCollection("habits");
  const marksQ = useCollection("habitMarks");
  const projectsQ = useCollection("projects");
  const spheresQ = useCollection("spheres");
  const habitsRec = useRecords("habits");
  const cloud = useCloud(["habits", "projects", "spheres"]);
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const goalRef = useRef<HTMLInputElement>(null);
  const unitRef = useRef<HTMLInputElement>(null);
  const stepRef = useRef<HTMLInputElement>(null);

  const editing =
    target.mode === "edit"
      ? (habitsQ.data ?? []).find((h) => h.id === target.habitId && !h.deletedAt)
      : null;

  const spheresLive = useMemo(() => liveSpheres(spheresQ.data ?? []), [spheresQ.data]);
  const liveIds = useMemo(() => spheresLive.map((s) => s.id), [spheresLive]);
  const sphereById = useMemo(() => new Map(spheresLive.map((s) => [s.id, s])), [spheresLive]);
  const recentFromHabits = useMemo(() => {
    const byId = new Map((habitsQ.data ?? []).map((h) => [h.id, h]));
    return recentSphereIds(habitsQ.data ?? [], (id) => byId.get(id)?.sphereIds ?? []);
  }, [habitsQ.data]);

  const initialSelected = (
    editing ? editing.sphereIds : target.mode === "new" ? (target.sphereIds ?? []) : []
  ).filter((id) => sphereById.has(id));
  const ordered0 = orderSheetSpheres(liveIds, new Set(initialSelected), recentFromHabits);

  const [title, setTitle] = useState(
    () => editing?.title ?? (target.mode === "new" ? (target.title ?? "") : ""),
  );
  const [dir, setDir] = useState<HabitDir>(() => editing?.dir ?? "build");
  const [kind, setKind] = useState<HabitKind>(() => editing?.kind ?? "yesno");
  const [goal, setGoal] = useState(() =>
    editing && editing.kind !== "yesno" ? String(editing.goal) : String(HABIT_GOALS.yesno),
  );
  const [unit, setUnit] = useState(() =>
    editing && editing.kind === "amount" ? editing.unit || "" : "",
  );
  const [step, setStep] = useState(() => {
    if (editing) {
      const s = habitStep(editing);
      return s ? String(s) : "";
    }
    return HABIT_STEPS.yesno ? String(HABIT_STEPS.yesno) : "";
  });
  const [weekdays, setWeekdays] = useState(
    () => new Set(editing ? (editing.weekdays ?? [0, 1, 2, 3, 4, 5, 6]) : [0, 1, 2, 3, 4, 5, 6]),
  );
  const [part, setPart] = useState<PartKey>(() => {
    if (editing) return (editing.dayPart as PartKey) || "any";
    if (target.mode === "new" && target.part && PART_KEYS.includes(target.part)) return target.part;
    return "any";
  });
  const [color, setColor] = useState(() => editing?.color ?? nextHabitColor(habitsQ.data ?? []));
  const [icon, setIcon] = useState<string | null>(() => editing?.icon ?? null);
  const [colorOpen, setColorOpen] = useState(false);
  const [iconOpen, setIconOpen] = useState(false);
  const [spheres, setSpheres] = useState(() => new Set(initialSelected));
  const [allSpheres, setAllSpheres] = useState(false);
  const [shown, setShown] = useState(() => ordered0.shown);
  const [order, setOrder] = useState(() => ordered0.order);
  const [projectId, setProjectId] = useState<string | null>(() => {
    if (editing) return editing.projectId;
    if (target.mode === "new" && target.projectId) return target.projectId;
    return null;
  });
  // Count toward balance (#151): null if untouched, defaults by direction (yes for build, no for quit).
  const [inBalance, setInBalance] = useState<boolean | null>(() => editing?.inBalance ?? null);
  const balanceOn = inBalance ?? dir !== "quit";

  const changeKind = (next: HabitKind) => {
    if (kind === next) return;
    const was = kind;
    setKind(next);
    if (goal === "" || Number(goal) === HABIT_GOALS[was]) setGoal(String(HABIT_GOALS[next]));
    if (step === "" || Number(step) === (HABIT_STEPS[was] || 0)) {
      setStep(HABIT_STEPS[next] ? String(HABIT_STEPS[next]) : "");
    }
  };

  const effectiveShown = shown.size || !liveIds.length ? shown : ordered0.shown;
  const effectiveOrder = order.length || !liveIds.length ? order : ordered0.order;
  const visibleSpheres = visibleSheetSpheres(
    liveIds,
    spheres,
    effectiveShown,
    allSpheres,
    effectiveOrder,
  );

  const projects = useMemo(
    () => sheetProjects(projectsQ.data ?? [], projectId, target.day),
    [projectsQ.data, projectId, target.day],
  );
  const selectedProject = projectId ? (projects.find((p) => p.id === projectId) ?? null) : null;
  const projectTitle = selectedProject ? selectedProject.title.trim() || "Untitled" : "No project";

  const showKindSwitch = target.mode === "new" && target.fromToday;
  const close = () => onOpenChange(false);

  const toggleSphere = (id: string) => {
    setSpheres((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onSave = async () => {
    // Read values directly from DOM inputs so automated fills cannot race React state.
    const trimmed = (titleRef.current?.value ?? title).trim();
    if (!trimmed) {
      toast("Title required");
      return;
    }
    if (!weekdays.size) {
      toast("Pick at least one weekday");
      return;
    }
    const goalVal = goalRef.current?.value ?? goal;
    const unitVal = unitRef.current?.value ?? unit;
    const stepVal = stepRef.current?.value ?? step;
    let goalNum = 1;
    if (kind !== "yesno") {
      goalNum = Number(String(goalVal).replace(",", "."));
      if (!(goalNum > 0) || !Number.isFinite(goalNum)) {
        toast("Goal must be a number greater than zero");
        return;
      }
    }
    const stepRaw = String(stepVal).replace(",", ".").trim();
    const stepNum = Number(stepRaw);
    const stepUsed = kind !== "yesno" && stepRaw !== "";
    if (stepUsed && (!(stepNum >= 0) || !Number.isFinite(stepNum))) {
      toast("Tap step must be a number");
      return;
    }
    if (!cloud.ok) {
      toast(`Cloud offline (${cloud.reason}) — not saving`);
      return;
    }
    if (busy) return;
    setBusy(true);

    const live = liveHabits(habitsQ.data ?? []);
    const id = editing?.id ?? newId();
    const startDate = habitStartToSave(
      editing,
      marksQ.data ?? [],
      target.mode === "new" ? target.day : today(),
    );
    const archive = habitArchiveFields(editing, !!editing?.archived, startDate);

    const draft: Draft<"habits"> = {
      id,
      title: trimmed,
      kind,
      dir,
      goal: goalNum,
      step: stepUsed && stepNum > 0 ? stepNum : null,
      unit: kind === "amount" ? unitVal.trim() : kind === "time" ? "мин" : "",
      weekdays: [...weekdays].sort((a, b) => a - b),
      dayPart: part,
      color,
      icon,
      sphereIds: [...spheres],
      projectId: projectId || null,
      archived: archive.archived,
      inBalance: editing ? inBalance : balanceOn,
      startDate,
      endDate: archive.endDate,
      order: editing?.order ?? 1 + Math.max(0, ...live.map((h) => h.order || 0)),
      nowDay: editing?.nowDay ?? null,
      orderS: editing?.orderS ?? null,
      orderP: editing?.orderP ?? null,
      orderN: editing?.orderN ?? null,
    };

    try {
      const res = await saveRecordFn({
        data: { coll: "habits", record: draft, knownUpdatedAt: editing?.updatedAt ?? null },
      });
      if (!res.ok) {
        if (res.code === "conflict") toast(CONFLICT_TEXT);
        else toast(`Could not save: record (code: ${res.code})`);
        await qc.invalidateQueries({ queryKey: collectionQuery("habits").queryKey });
        return;
      }
      await qc.invalidateQueries({ queryKey: collectionQuery("habits").queryKey });
      close();
      onSaved?.();
      toast(editing ? "Saved" : "Habit added 🌱");
    } catch (e) {
      console.error(e);
      toast(`Could not save: record (code: ${errorCode(e)})`);
    } finally {
      setBusy(false);
    }
  };

  const onToggleArchive = async () => {
    if (!editing) return;
    if (!cloud.ok) {
      toast(`Cloud offline (${cloud.reason}) — not saving`);
      return;
    }
    if (busy) return;
    setBusy(true);

    const startDate = habitStartToSave(editing, marksQ.data ?? [], today());
    const nextArchived = !editing.archived;
    const archive = habitArchiveFields(editing, nextArchived, startDate);
    const draft: Draft<"habits"> = {
      id: editing.id,
      title: editing.title,
      kind: editing.kind,
      dir: editing.dir,
      goal: editing.goal,
      step: editing.step,
      unit: editing.unit,
      weekdays: editing.weekdays,
      dayPart: editing.dayPart,
      color: editing.color,
      sphereIds: editing.sphereIds,
      projectId: editing.projectId,
      archived: archive.archived,
      inBalance: editing.inBalance,
      startDate,
      endDate: archive.endDate,
      order: editing.order,
      nowDay: editing.nowDay,
      orderS: editing.orderS,
      orderP: editing.orderP,
      orderN: editing.orderN,
    };

    try {
      const res = await saveRecordFn({
        data: { coll: "habits", record: draft, knownUpdatedAt: editing.updatedAt ?? null },
      });
      if (!res.ok) {
        if (res.code === "conflict") toast(CONFLICT_TEXT);
        else toast(`Could not save: record (code: ${res.code})`);
        await qc.invalidateQueries({ queryKey: collectionQuery("habits").queryKey });
        return;
      }
      await qc.invalidateQueries({ queryKey: collectionQuery("habits").queryKey });
      close();
      onSaved?.();
      toast(nextArchived ? "Habit archived" : "Habit restored from archive");
    } catch (e) {
      console.error(e);
      toast(`Could not save: record (code: ${errorCode(e)})`);
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    if (!editing) return;
    close();
    const ok = await confirm({
      title: `Delete “${editing.title || ""}”?`,
      text: "The habit will leave the list. Restore from backup or a file.",
      yes: "Delete",
      danger: true,
    });
    if (!ok) return;
    habitsRec.remove(editing.id);
    onSaved?.();
    toast("Habit deleted");
  };

  const metricSuffix = kind === "time" ? "min" : kind === "count" ? "times" : unit.trim();

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Habit" : "New habit"}
      actions={
        <>
          {editing ? (
            <Menu>
              <MenuTrigger asChild>
                <Round size="sm" aria-label="More" aria-haspopup="menu">
                  <Icon name="more" size={20} />
                </Round>
              </MenuTrigger>
              <MenuContent label="More" size="s" align="end">
                <MenuItem onSelect={() => void onToggleArchive()}>
                  <Icon name={editing.archived ? "undo" : "inbox"} size={20} />
                  <span>{editing.archived ? "Restore from archive" : "Archive"}</span>
                </MenuItem>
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
        </>
      }
    >
      <div data-slot="habit-ed">
        {showKindSwitch ? (
          <div className="mb-sp-7" data-slot="kindsw">
            <Segmented
              label="What to create"
              value="habit"
              onChange={(v) => {
                const preset = { title: title.trim(), part, sphereIds: [...spheres], projectId };
                if (v === "task") onSwitchToTask?.(preset);
                else if (v === "note") onSwitchToNote?.(preset);
              }}
              options={CREATE_KINDS}
            />
          </div>
        ) : null}

        <div data-slot="hb-title-row" className="flex items-center gap-sp-4">
          <button
            type="button"
            data-slot="hb-color-btn"
            aria-label="Habit color"
            aria-expanded={colorOpen}
            className={cn("grid place-items-center text-white", colorOpen && "shadow-swatch")}
            style={{ background: color, ["--hc" as string]: color }}
            onClick={() => setColorOpen((o) => !o)}
          >
            {icon ? (
              <PickIcon name={icon} size={18} />
            ) : (
              <Icon name="repeat" size={16} stroke={2.4} />
            )}
          </button>
          <Input
            ref={titleRef}
            id="hbName"
            className="mb-0 flex-1"
            maxLength={80}
            autoComplete="off"
            placeholder="Habit name"
            enterKeyHint="done"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void onSave();
              }
            }}
            autoFocus={!editing}
          />
        </div>

        {colorOpen ? (
          <div
            data-slot="hb-color-tray"
            className="mt-sp-4 rounded-md border border-field-edge bg-gray-soft p-sp-5"
          >
            <div
              role="radiogroup"
              aria-label="Color"
              className="grid grid-cols-5 justify-items-center gap-sp-4"
            >
              {SPHERE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={c === color}
                  aria-label={`Color ${c}`}
                  data-c={c}
                  className={cn("size-btn-m rounded-pill", c === color && "shadow-swatch")}
                  style={{ background: c }}
                  onClick={() => {
                    setColor(c);
                    setColorOpen(false);
                  }}
                />
              ))}
            </div>
            <div className="mt-sp-5 flex items-center justify-between gap-sp-3 border-t border-field-edge pt-sp-4">
              <Button
                type="button"
                variant="ghost"
                className="min-h-btn-s w-auto px-sp-5 text-small"
                onClick={() => {
                  setColorOpen(false);
                  setIconOpen(true);
                }}
              >
                Choose icon
              </Button>
              {icon ? (
                <button
                  type="button"
                  className="text-small text-ink3"
                  onClick={() => setIcon(null)}
                >
                  Reset icon
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
        <IconPick
          open={iconOpen}
          onOpenChange={setIconOpen}
          value={icon}
          onPick={(next) => {
            setIcon(next);
            setIconOpen(false);
          }}
        />

        <p className={SEC_LABEL}>Direction</p>
        <Segmented
          label="Direction"
          value={dir}
          onChange={(v) => setDir(v)}
          options={(Object.keys(HABIT_DIRS) as HabitDir[]).map((k) => ({
            value: k,
            label: HABIT_DIRS[k],
          }))}
        />

        <p className={SEC_LABEL}>How to track</p>
        <Segmented
          label="Habit type"
          value={kind}
          onChange={changeKind}
          className="[&>button]:px-sp-2 [&>button]:whitespace-nowrap"
          options={(Object.keys(HABIT_KINDS) as HabitKind[]).map((k) => ({
            value: k,
            label: HABIT_KINDS[k],
          }))}
        />

        {kind !== "yesno" ? (
          <div data-slot="hb-metrics" className="mt-sp-5 grid grid-cols-2 gap-sp-4">
            <label data-slot="hb-field">
              <span data-slot="hml">{dir === "quit" ? "Max per day" : "Daily goal"}</span>
              <span data-slot="hb-input-wrap">
                <input
                  ref={goalRef}
                  data-slot="hbnum"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  placeholder="0"
                  aria-label="Daily goal"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                />
                {kind !== "amount" ? <small>{metricSuffix}</small> : null}
              </span>
            </label>

            {kind === "amount" ? (
              <label data-slot="hb-field">
                <span data-slot="hml">Unit</span>
                <span data-slot="hb-input-wrap">
                  <input
                    ref={unitRef}
                    data-slot="hbunit"
                    maxLength={20}
                    autoComplete="off"
                    placeholder="km, L, steps…"
                    aria-label="Unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                  />
                </span>
              </label>
            ) : null}

            <label data-slot="hb-field">
              <span data-slot="hml">Tap step</span>
              <span data-slot="hb-input-wrap">
                <input
                  ref={stepRef}
                  data-slot="hbnum"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  placeholder="—"
                  aria-label="Tap step"
                  value={step}
                  onChange={(e) => setStep(e.target.value)}
                />
                {metricSuffix ? <small>{metricSuffix}</small> : null}
              </span>
            </label>

            {kind === "amount" ? (
              <p className="m-0 self-end pb-sp-3 text-tiny leading-[1.35] text-ink3">
                Empty — tap the value to enter a number
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-sp-7 mb-sp-3 flex items-baseline justify-between gap-sp-4">
          <p className="m-0 text-small text-ink2">Weekdays</p>
          <span data-slot="hb-wdays-sum" className="text-small text-ink3">
            {habitWeekdaysSummary(weekdays)}
          </span>
        </div>
        <div
          data-slot="wdays"
          className="grid grid-cols-7 gap-sp-3"
          role="group"
          aria-label="Weekdays"
        >
          {WEEKDAYS_SHORT.map((n, i) => (
            <button
              key={n}
              type="button"
              data-slot="wday"
              aria-pressed={weekdays.has(i)}
              className="h-btn-m rounded-pill bg-gray-soft text-small font-semibold text-ink2"
              onClick={() => {
                setWeekdays((prev) => {
                  const next = new Set(prev);
                  if (next.has(i)) next.delete(i);
                  else next.add(i);
                  return next;
                });
              }}
            >
              {n}
            </button>
          ))}
        </div>

        <p className={SEC_LABEL}>Part of day</p>
        <Segmented
          label="Part of day"
          value={part}
          onChange={setPart}
          className="[&>button]:px-sp-2 [&>button]:whitespace-nowrap"
          options={PART_KEYS.map((k) => ({
            value: k,
            label: PART_NAMES[k],
          }))}
        />

        <SpheresBlock
          visible={visibleSpheres}
          sphereById={sphereById}
          selected={spheres}
          liveIds={liveIds}
          shown={effectiveShown}
          allOpen={allSpheres}
          onToggle={toggleSphere}
          onShowAll={() => setAllSpheres(true)}
          onCollapse={() => {
            const next = orderSheetSpheres(liveIds, spheres, recentFromHabits);
            setShown(next.shown);
            setOrder(next.order);
            setAllSpheres(false);
          }}
          labelClassName={SEC_LABEL}
          emptyText="No spheres yet"
        />

        <div data-slot="hb-footer" className="mt-sp-7 border-t border-soft pt-sp-6">
          <div className="flex items-center justify-between gap-sp-5">
            <span className="text-small text-ink2">Project</span>
            <div data-slot="task-project" className="relative min-w-0">
              <Menu>
                <MenuTrigger asChild>
                  <button
                    type="button"
                    data-slot="chip"
                    aria-label={`Project: ${projectTitle}`}
                    aria-pressed={!!selectedProject}
                    className="flex min-h-btn-m max-w-full items-center gap-sp-4 rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold"
                  >
                    <Icon name="navProjects" size={18} />
                    <span className="truncate">{projectTitle}</span>
                    <span aria-hidden="true">⌄</span>
                  </button>
                </MenuTrigger>
                <MenuContent label="Habit project" size="s" align="end">
                  <MenuRadioGroup
                    value={projectId ?? ""}
                    onValueChange={(v) => setProjectId(v || null)}
                  >
                    <MenuRadioItem value="">No project</MenuRadioItem>
                    {projects.map((p) => (
                      <MenuRadioItem key={p.id} value={p.id}>
                        <span>{p.title.trim() || "Untitled"}</span>
                      </MenuRadioItem>
                    ))}
                  </MenuRadioGroup>
                </MenuContent>
              </Menu>
            </div>
          </div>

          <button
            type="button"
            data-slot="toggle"
            role="switch"
            aria-checked={balanceOn}
            onClick={() => setInBalance(!balanceOn)}
          >
            <span>
              Count toward balance
              <small>Turn off for duty habits, e.g. medication</small>
            </span>
            <i data-slot="sw" aria-hidden="true" />
          </button>
        </div>
      </div>
    </Sheet>
  );
}

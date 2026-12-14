// Habit create/edit sheet (#habitEd) — app/js/habits.js (11.1).
import { useMemo, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { confirm } from "~/components/ui/confirm";
import { Input } from "~/components/ui/field";
import { Segmented } from "~/components/ui/segmented";
import { CREATE_KINDS } from "~/components/today/day-logs";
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
import { useQueryClient } from "@tanstack/react-query";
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
  liveHabits,
  nextHabitColor,
  type HabitDir,
  type HabitKind,
} from "~/lib/habits";
import { newId } from "~/lib/id";
import { SPHERE_COLORS, liveSpheres } from "~/lib/spheres";
import { PART_KEYS, PART_NAMES } from "~/lib/task-sheet";
import type { PartKey } from "~/lib/today-board";
import { cn } from "~/lib/utils";

export type HabitSheetTarget =
  | null
  | {
      mode: "new";
      day: Day;
      part?: PartKey;
      sphereIds?: string[];
      projectId?: string | null;
      title?: string;
      /** true when opened from "+" on Today (shows Task/Habit switcher). */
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
  /** Switch from "Привычка" (Habit) to "Дело" (Task) while creating. */
  onSwitchToTask?: (preset: {
    title: string;
    part: PartKey;
    sphereIds: string[];
    projectId: string | null;
  }) => void;
  /** Switch from "Привычка" (Habit) to "Заметка" (Note) while creating (#48). */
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
      <Sheet open={false} onOpenChange={onOpenChange} title="Привычка">
        {null}
      </Sheet>
    );
  }
  return (
    <HabitSheetBody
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
  /** Switch from "Привычка" (Habit) to "Заметка" (Note) while creating (#48). */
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
  const [spheres, setSpheres] = useState(
    () =>
      new Set(editing ? editing.sphereIds : target.mode === "new" ? (target.sphereIds ?? []) : []),
  );
  const [projectId, setProjectId] = useState<string | null>(() => {
    if (editing) return editing.projectId;
    if (target.mode === "new" && target.projectId) return target.projectId;
    return null;
  });
  const [archived, setArchived] = useState(() => !!editing?.archived);
  // "Учитывать в балансе" (Include in balance, #151): null if untouched, defaults by kind like
  // habitInBalance in lib/balance.ts: yes for "create", no for "quit". Leave existing unset habits as-is.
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

  const spheresLive = useMemo(() => liveSpheres(spheresQ.data ?? []), [spheresQ.data]);

  const projects = useMemo(() => {
    const year = Number(target.day.slice(0, 4));
    const list = (projectsQ.data ?? [])
      .filter(
        (p) =>
          !p.deletedAt &&
          (!p.status || p.status === "active") &&
          (p.year == null || p.year === year),
      )
      .sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || (a.order || 0) - (b.order || 0));
    const selected = projectId ? (projectsQ.data ?? []).find((p) => p.id === projectId) : null;
    if (selected && !selected.deletedAt && !list.some((p) => p.id === selected.id)) {
      list.push(selected);
    }
    return list;
  }, [projectsQ.data, projectId, target.day]);

  const projectTitle =
    (projectId && projects.find((p) => p.id === projectId)?.title) || "Без проекта";

  const showKindSwitch = target.mode === "new" && target.fromToday;
  const close = () => onOpenChange(false);

  const onSave = async () => {
    // Read values directly from DOM inputs: Playwright fill can race ahead of React state.
    const trimmed = (titleRef.current?.value ?? title).trim();
    if (!trimmed) {
      toast("Нужно название");
      return;
    }
    if (!weekdays.size) {
      toast("Выбери хотя бы один день недели");
      return;
    }
    const goalVal = goalRef.current?.value ?? goal;
    const unitVal = unitRef.current?.value ?? unit;
    const stepVal = stepRef.current?.value ?? step;
    let goalNum = 1;
    if (kind !== "yesno") {
      goalNum = Number(String(goalVal).replace(",", "."));
      if (!(goalNum > 0) || !Number.isFinite(goalNum)) {
        toast("Цель — число больше нуля");
        return;
      }
    }
    const stepRaw = String(stepVal).replace(",", ".").trim();
    const stepNum = Number(stepRaw);
    const stepUsed = kind !== "yesno" && stepRaw !== "";
    if (stepUsed && (!(stepNum >= 0) || !Number.isFinite(stepNum))) {
      toast("Шаг тапа — число");
      return;
    }
    if (!cloud.ok) {
      toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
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
    const archive = habitArchiveFields(editing, archived, startDate);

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
        else toast(`Не получилось сохранить: запись (код: ${res.code})`);
        await qc.invalidateQueries({ queryKey: collectionQuery("habits").queryKey });
        return;
      }
      await qc.invalidateQueries({ queryKey: collectionQuery("habits").queryKey });
      close();
      onSaved?.();
      toast(editing ? "Сохранено" : "Привычка добавлена 🌱");
    } catch (e) {
      console.error(e);
      toast(`Не получилось сохранить: запись (код: ${errorCode(e)})`);
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    if (!editing) return;
    close();
    const ok = await confirm({
      title: `Удалить «${editing.title || ""}»?`,
      text: "Привычка уйдёт из списка. Вернуть можно из бэкапа или файла.",
      yes: "Удалить",
      danger: true,
    });
    if (!ok) return;
    habitsRec.remove(editing.id);
    onSaved?.();
    toast("Привычка удалена");
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={editing ? "Привычка" : "Новая привычка"}>
      <div data-slot="habit-ed">
        {showKindSwitch ? (
          <div className="mb-sp-7" data-slot="kindsw">
            <Segmented
              label="Что создать"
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

        <Input
          ref={titleRef}
          id="hbName"
          maxLength={80}
          autoComplete="off"
          placeholder="Название привычки"
          enterKeyHint="done"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus={!editing}
        />

        <p className="mt-sp-3 mb-sp-5 text-small text-ink2">Направление</p>
        <Segmented
          label="Направление"
          value={dir}
          onChange={(v) => setDir(v)}
          options={(Object.keys(HABIT_DIRS) as HabitDir[]).map((k) => ({
            value: k,
            label: HABIT_DIRS[k],
          }))}
        />

        <p className="mt-sp-3 mb-sp-5 text-small text-ink2">Как считать</p>
        {/* No mb: gap to next label/row comes solely from its mt or .hm padding */}
        <div className="flex flex-wrap gap-sp-4" role="radiogroup" aria-label="Тип привычки">
          {(Object.keys(HABIT_KINDS) as HabitKind[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              data-slot="chip"
              aria-checked={kind === k}
              aria-pressed={kind === k}
              className={cn(
                "flex min-h-btn-m flex-none items-center rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold",
                kind === k && "bg-sel text-white",
              )}
              onClick={() => changeKind(k)}
            >
              {HABIT_KINDS[k]}
            </button>
          ))}
        </div>

        {kind !== "yesno" ? (
          <div data-slot="hm-row">
            <span data-slot="hml">{dir === "quit" ? "Не больше в день" : "Цель на день"}</span>
            <input
              ref={goalRef}
              data-slot="hbnum"
              className="hbnum"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="0"
              aria-label="Цель на день"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            />
            {/* Empty small tag with amount matches #hbUnitFix: gap+margin give 16px before unit */}
            <small className="text-tiny">
              {kind === "time" ? "мин" : kind === "count" ? "раз" : ""}
            </small>
            {kind === "amount" ? (
              <input
                ref={unitRef}
                data-slot="hbunit"
                className="hbunit"
                maxLength={20}
                autoComplete="off"
                placeholder="Единица: км, л, шаги…"
                aria-label="Единица"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            ) : null}
          </div>
        ) : null}

        {kind !== "yesno" ? (
          <div data-slot="hm-row">
            <span data-slot="hml">Один тап добавляет</span>
            <input
              ref={stepRef}
              data-slot="hbnum"
              className="hbnum"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="—"
              aria-label="Шаг тапа"
              value={step}
              onChange={(e) => setStep(e.target.value)}
            />
            <small className="text-tiny">
              {kind === "time" ? "мин" : kind === "count" ? "раз" : unit.trim()}
            </small>
          </div>
        ) : null}
        {kind === "amount" ? (
          <p className="mt-sp-3 mb-sp-5 text-small text-ink3">
            Пусто — тап по значению открывает ввод числа
          </p>
        ) : null}

        <p className="mt-sp-3 mb-sp-5 text-small text-ink2">Дни недели</p>
        <div
          data-slot="wdays"
          className="grid grid-cols-7 gap-sp-3"
          role="group"
          aria-label="Дни недели"
        >
          {WEEKDAYS_SHORT.map((n, i) => (
            <button
              key={n}
              type="button"
              aria-pressed={weekdays.has(i)}
              className={cn(
                "h-btn-m rounded-pill bg-gray-soft text-small font-semibold text-ink2",
                weekdays.has(i) && "bg-sel text-white",
              )}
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

        <p className="mt-sp-3 mb-sp-5 text-small text-ink2">Часть дня</p>
        <div className="flex flex-wrap gap-sp-4">
          {PART_KEYS.map((k) => (
            <button
              key={k}
              type="button"
              data-slot="chip"
              aria-pressed={part === k}
              className={cn(
                "flex min-h-btn-m flex-none items-center rounded-pill bg-gray-soft px-sp-6 text-ui font-semibold",
                part === k && "bg-sel text-white",
              )}
              onClick={() => setPart(k)}
            >
              {PART_NAMES[k]}
            </button>
          ))}
        </div>

        <p className="mt-sp-3 mb-sp-5 text-small text-ink2">Цвет</p>
        <div className="flex flex-wrap gap-sp-5" role="radiogroup" aria-label="Цвет">
          {SPHERE_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={c === color}
              aria-label={`Цвет ${c}`}
              data-c={c}
              className={cn("size-btn-m rounded-pill", c === color && "shadow-swatch")}
              style={{ background: c }}
              onClick={() => setColor(c)}
            />
          ))}
        </div>

        <p className="mt-sp-3 mb-sp-5 text-small text-ink2">Сферы</p>
        <div className="flex flex-wrap gap-sp-4">
          {spheresLive.map((sp) => (
            <button
              key={sp.id}
              type="button"
              data-slot="chip"
              aria-pressed={spheres.has(sp.id)}
              className={cn(
                "flex min-h-btn-m flex-none items-center gap-sp-4 rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold",
                spheres.has(sp.id) && "bg-sel text-white",
              )}
              onClick={() => {
                setSpheres((prev) => {
                  const next = new Set(prev);
                  if (next.has(sp.id)) next.delete(sp.id);
                  else next.add(sp.id);
                  return next;
                });
              }}
            >
              <i data-slot="sphere-dot" style={{ background: sp.color }} aria-hidden="true" />
              {sp.title}
            </button>
          ))}
        </div>

        <button
          type="button"
          data-slot="toggle"
          role="switch"
          aria-checked={balanceOn}
          className="mb-sp-5"
          onClick={() => setInBalance(!balanceOn)}
        >
          <span>
            Учитывать в балансе
            <small>Выключите для привычек-обязанностей, например таблеток</small>
          </span>
          <i data-slot="sw" aria-hidden="true" />
        </button>

        <p className="mt-sp-3 mb-sp-5 text-small text-ink2">Проект</p>
        <div className="flex flex-wrap gap-sp-4">
          <label
            data-slot="datechip"
            className={cn(
              "chip relative flex min-h-btn-m items-center gap-sp-4 rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold",
              projectId && "aria-pressed",
            )}
            aria-pressed={!!projectId}
          >
            <span>{projectTitle}</span>
            <span aria-hidden="true">▾</span>
            <select
              aria-label="Проект"
              className="absolute inset-0 cursor-pointer opacity-0"
              value={projectId ?? ""}
              onChange={(e) => setProjectId(e.target.value || null)}
            >
              <option value="">Без проекта</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title || "Без названия"}
                </option>
              ))}
            </select>
          </label>
        </div>

        {editing ? (
          <button
            type="button"
            data-slot="toggle"
            role="switch"
            aria-checked={archived}
            className="mt-sp-7"
            onClick={() => setArchived((a) => !a)}
          >
            <span>
              В архив
              <small>Не показывается среди привычек, история остаётся</small>
            </span>
            <i data-slot="sw" aria-hidden="true" />
          </button>
        ) : null}

        <div className="mt-sp-8 flex gap-sp-5">
          {editing ? (
            <Button variant="danger" className="flex-1" onClick={() => void onDelete()}>
              Удалить
            </Button>
          ) : null}
          <Button className="flex-1" onClick={() => void onSave()}>
            Сохранить
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

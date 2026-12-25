// Habit form (#657): a new habit and an existing one. Five questions: name and icon, how to mark it,
// on which days, when, for which sphere; the row of Today at the end follows every change.
// Icon and color: habit-sheet-look.tsx. Look: styles/habits.css.
// Target: docs/design-reference.md, "Habit form".
import { SaveErrorStrip } from "~/components/ui/state";
import { useSheetSave } from "~/components/ui/use-sheet-save";
import { useMemo, useRef, useState } from "react";
import { HabitTile, habitTint } from "~/components/habits/habit-tile";
import { Icon } from "~/components/icons/icon";
import { useTimerPool } from "~/components/shell/timer";
import { HabitDayRow } from "~/components/today/habit-day-row";
import { HabitLook } from "~/components/today/habit-sheet-look";
import { ChipGroup, type ChipItem } from "~/components/today/task-sheet-chips";
import { KindSwitch, type TurnProps, useTurnInto } from "~/components/today/turn-into";
import type { SheetGroup } from "~/components/today/task-sheet-when";
import { Chip } from "~/components/ui/chip";
import { Input } from "~/components/ui/field";
import { Notice } from "~/components/ui/notice";
import { Segmented } from "~/components/ui/segmented";
import { FormHead, SheetBody } from "~/components/ui/sheet";
import { useSheetGrow } from "~/components/ui/sheet-motion";
import { toast } from "~/components/ui/toast";
import type { Draft, Row } from "~/data/collections";
import { draftOf, useCollection, useRecords } from "~/data/use-data";
import { type Day, today } from "~/lib/dates";
import { fmtNum, WEEKDAYS_LONG } from "~/lib/format";
import {
  HABIT_GOALS,
  HABIT_KINDS,
  habitDaysCount,
  type HabitDir,
  type HabitKind,
  habitMarkId,
  type HabitMarkRecord,
  habitPlansToSave,
  type HabitRecord,
  habitStartToSave,
  lastHabitOrder,
  markPatch,
  nextHabitColor,
} from "~/lib/habits";
import { newId } from "~/lib/id";
import { liveSpheres } from "~/lib/spheres";
import {
  chipList,
  chipRow,
  PART_KEYS,
  PART_NAMES,
  rankSpheres,
  recentSphereIds,
  sheetProjects,
} from "~/lib/task-sheet";
import { partOf, type PartKey, toBoardHabit } from "~/lib/today-board";
import { type EntryKind, type EntrySeed, HABIT_TITLE_MAX, habitLosesText } from "~/lib/turn-into";

/** What a new habit starts with, when it is not empty. */
type HabitStarter = {
  title: string;
  icon: string;
  kind: HabitKind;
  goal: number;
  unit: string;
};

export type HabitSheetTarget =
  | null
  | {
      mode: "new";
      day: Day;
      part?: PartKey;
      sphereIds?: string[];
      projectId?: string | null;
      idea?: HabitStarter;
    }
  | { mode: "edit"; habitId: string; day: Day };

export type HabitTarget = Exclude<HabitSheetTarget, null>;
type Target = HabitTarget;

const UNIT_MAX = 20;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const NO_MARKS: ReadonlyMap<string, HabitMarkRecord> = new Map();

export type HabitFormState = {
  title: string;
  icon: string | null;
  color: string;
  kind: HabitKind;
  dir: HabitDir;
  /** As typed; empty while there is no number */
  goal: string;
  unit: string;
  weekdays: number[];
  part: PartKey;
  spheres: string[];
  projectId: string | null;
};

const goalOf = (form: HabitFormState): number =>
  form.kind === "yesno" ? 1 : Number(form.goal.replace(",", ".")) || 0;

function savedForm(
  target: Target,
  editing: HabitRecord | null,
  color: string,
  seed?: EntrySeed,
): HabitFormState {
  if (editing) {
    return {
      title: editing.title,
      icon: editing.icon ?? null,
      color: editing.color,
      kind: editing.kind,
      dir: editing.dir,
      goal: fmtNum(editing.goal),
      unit: editing.kind === "count" ? (editing.unit ?? "") : "",
      weekdays: editing.weekdays?.length ? editing.weekdays : EVERY_DAY,
      part: partOf({ dayPart: editing.dayPart || "any" }),
      spheres: editing.sphereIds ?? [],
      projectId: editing.projectId ?? null,
    };
  }
  const start = target.mode === "new" ? target : null;
  const idea = start?.idea;
  const empty: HabitFormState = {
    title: idea?.title ?? "",
    icon: idea?.icon ?? "leaf",
    color,
    kind: idea?.kind ?? "yesno",
    dir: "build",
    goal: String(idea?.goal ?? HABIT_GOALS.yesno),
    unit: idea?.unit ?? "",
    weekdays: EVERY_DAY,
    part: start?.part ?? "any",
    spheres: start?.sphereIds ?? [],
    projectId: start?.projectId ?? null,
  };
  if (!seed) return empty;
  return {
    ...empty,
    title: seed.title.slice(0, HABIT_TITLE_MAX).trim(),
    weekdays: seed.weekdays ?? EVERY_DAY,
    part: seed.part,
    spheres: seed.spheres,
    projectId: seed.projectId,
  };
}

export function HabitForm({
  target,
  turn,
  onClose,
}: {
  target: Target;
  turn: TurnProps;
  onClose: () => void;
}) {
  const { source, seed } = turn;
  const habits = useCollection("habits").data ?? [];
  const marks = useCollection("habitMarks").data ?? [];
  const projectRows = useCollection("projects").data ?? [];
  const sphereRows = useCollection("spheres").data ?? [];
  const habitRecords = useRecords("habits");
  const markRecords = useRecords("habitMarks");
  const now = today();

  const [editing] = useState<HabitRecord | null>(() =>
    target.mode === "edit"
      ? (habits.find((h) => h.id === target.habitId && !h.deletedAt) ?? null)
      : null,
  );
  const [form, setForm] = useState<HabitFormState>(
    () => (editing && turn.kept) || savedForm(target, editing, nextHabitColor(habits), seed),
  );
  const set = (patch: Partial<HabitFormState>) => setForm((was) => ({ ...was, ...patch }));
  const [id] = useState(() => editing?.id ?? newId());

  // ── What opens in place ──

  const [look, setLook] = useState<"closed" | "open" | "all">("closed");
  const [allSpheres, setAllSpheres] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const counted = form.kind !== "yesno";
  useSheetGrow(body, [look, form.kind, allSpheres, projectsOpen].join());

  // ── Spheres and projects ──

  const spheres = new Map<string, ChipItem>(
    liveSpheres(sphereRows).map((s) => [s.id, { id: s.id, title: s.title, color: s.color }]),
  );
  const chosen = form.spheres.filter((s) => spheres.has(s));
  const recent = useMemo(() => {
    const byId = new Map(habits.map((h) => [h.id, h.sphereIds ?? []]));
    return recentSphereIds(habits, (h) => byId.get(h) ?? []);
  }, [habits]);
  // The row before the last change, so that chips keep their places
  const [row, setRow] = useState<string[]>([]);
  const [list, setList] = useState<string[]>([]);
  const sphereRow = chipRow({
    ranked: rankSpheres([...spheres.keys()], recent, []),
    selected: chosen,
    shown: row,
  });
  const toggleSphere = (s: string) => {
    setRow(sphereRow);
    set({
      spheres: form.spheres.includes(s)
        ? form.spheres.filter((x) => x !== s)
        : [...form.spheres, s],
    });
  };
  const projects = sheetProjects(projectRows, form.projectId, now);
  const project = projects.find((p) => p.id === form.projectId);

  // ── Tracking ──

  const setKind = (kind: HabitKind) => {
    if (kind === form.kind) return;
    // A number nobody typed changes with the kind
    const suggested = Number(form.goal) === HABIT_GOALS[form.kind] || !form.goal;
    set({
      kind,
      dir: kind === "yesno" ? "build" : form.dir,
      goal: suggested || form.kind === "yesno" ? String(HABIT_GOALS[kind]) : form.goal,
    });
  };
  const toggleDay = (d: number) => {
    const next = form.weekdays.includes(d)
      ? form.weekdays.filter((x) => x !== d)
      : [...form.weekdays, d].sort((a, b) => a - b);
    // One day always stays chosen
    if (next.length) set({ weekdays: next });
  };

  // ── The habit as it would be saved; the row of Today shows it ──

  const goal = goalOf(form);
  const plan = {
    kind: form.kind,
    dir: counted ? form.dir : ("build" as const),
    goal,
    unit: form.kind === "time" ? "min" : form.kind === "count" ? form.unit.trim() : "",
    weekdays: form.weekdays,
  };
  const startDate = habitStartToSave(editing, marks, target.day);
  const draft = {
    id,
    title: form.title.trim(),
    ...plan,
    pastPlans: editing ? habitPlansToSave(editing, plan, startDate, now) : null,
    dayPart: form.part,
    color: form.color,
    icon: form.icon,
    sphereIds: form.spheres,
    projectId: form.projectId,
    startDate,
    ...(editing ? {} : { order: lastHabitOrder(habits) }),
  } satisfies Draft<"habits">;
  const ownMarks = useMemo(
    () =>
      editing
        ? new Map(marks.filter((m) => m.habitId === editing.id).map((m) => [m.id, m]))
        : NO_MARKS,
    [editing, marks],
  );

  // ── Another kind of entry ──

  const turnInto = useTurnInto(source);
  const timing = useTimerPool().sessions.some((s) => s.kind === "habit" && s.id === editing?.id);
  /** The other form takes what this one holds; the habit itself is not touched yet. */
  const turnTo = (kind: EntryKind) =>
    turn.onTurn(
      kind,
      {
        // A name that was only cut to fit goes on in full
        title:
          seed && form.title === seed.title.slice(0, HABIT_TITLE_MAX).trim()
            ? seed.title
            : form.title.trim(),
        note: seed?.note ?? "",
        part: form.part,
        spheres: chosen,
        projectId: form.projectId,
        weekdays: form.weekdays,
      },
      source ??
        (editing && {
          kind: "habit",
          entry: { coll: "habits", record: draftOf<"habits">(editing as Row<"habits">) },
          knownUpdatedAt: (editing as Row<"habits">).updatedAt,
          kept: form,
          forget: () => {},
        }),
    );
  /** "Cancel" and "Save" also forget the changes of the entry it comes from. */
  const finish = () => {
    source?.forget();
    onClose();
  };

  const sheetSave = useSheetSave();
  const canSave = !!draft.title && goal > 0 && !sheetSave.busy;
  const save = async () => {
    if (!canSave) return;
    if (turnInto) {
      if (await sheetSave.run(() => turnInto({ coll: "habits", record: draft }))) finish();
      return;
    }
    if (!(await sheetSave.run(() => habitRecords.saveAsync(draft, { silent: true })))) return;
    // The mark of today is measured by the new goal
    const mark = ownMarks.get(habitMarkId(id, now));
    if (mark && !mark.deletedAt) {
      const patch = markPatch(plan, mark.value);
      if (patch.slip !== mark.slip) markRecords.save({ id: mark.id, ...patch });
    }
    onClose();
    toast(editing ? "Saved" : "Habit added");
  };

  return (
    <div
      ref={body}
      data-slot="habit-form"
      data-tint=""
      style={habitTint(form.color)}
      className="flex min-h-0 flex-1 flex-col"
    >
      <FormHead
        title={
          editing || source ? (
            <KindSwitch kind="habit" timing={timing} onKind={turnTo} />
          ) : (
            "New habit"
          )
        }
        onCancel={finish}
        onSave={() => void save()}
        disabled={!canSave}
      />
      <SheetBody className="pt-0">
        {sheetSave.failed ? <SaveErrorStrip /> : null}
        {source && seed && habitLosesText(seed) ? (
          <div className="pt-sp-5">
            <Notice title="The rest of the text will not be kept" text="A habit has only a name." />
          </div>
        ) : null}
        <div data-slot="hf-name">
          <button
            type="button"
            aria-label="Icon and color"
            aria-expanded={look !== "closed"}
            onClick={() => setLook(look === "closed" ? "open" : "closed")}
          >
            <HabitTile icon={form.icon} size={24} />
          </button>
          <Input
            aria-label="Name"
            placeholder="Habit name"
            maxLength={HABIT_TITLE_MAX}
            autoComplete="off"
            enterKeyHint="done"
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur();
            }}
          />
        </div>
        {look === "closed" ? null : (
          <HabitLook
            icon={form.icon}
            color={form.color}
            all={look === "all"}
            onIcon={(icon) => set({ icon })}
            onColor={(color) => set({ color })}
            onAll={() => setLook(look === "all" ? "open" : "all")}
          />
        )}

        <FormGroup title="Track">
          <Segmented
            label="Track"
            value={form.kind}
            options={(Object.keys(HABIT_KINDS) as HabitKind[]).map((k) => ({
              value: k,
              label: HABIT_KINDS[k],
            }))}
            onChange={setKind}
          />
          {counted ? (
            <div data-slot="hf-goal">
              <Segmented
                label="Goal"
                value={form.dir}
                options={[
                  { value: "build", label: "At least" },
                  { value: "quit", label: "At most" },
                ]}
                onChange={(dir) => set({ dir })}
              />
              <Input
                data-number=""
                inputMode="decimal"
                maxLength={6}
                aria-label={form.kind === "time" ? "Minutes a day" : "Goal of a day"}
                autoComplete="off"
                value={form.goal}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => set({ goal: e.target.value.replace(/[^\d.,]/g, "") })}
              />
              {form.kind === "time" ? (
                <span>min a day</span>
              ) : (
                <Input
                  aria-label="Unit"
                  placeholder="glasses, km, pages"
                  maxLength={UNIT_MAX}
                  autoComplete="off"
                  autoCapitalize="none"
                  value={form.unit}
                  onChange={(e) => set({ unit: e.target.value })}
                />
              )}
            </div>
          ) : (
            <p>
              Mark it when it is done. For something to avoid, name what you want instead:
              “Phone-free breakfast”.
            </p>
          )}
        </FormGroup>

        <FormGroup title="Days">
          <div data-slot="hf-days" role="group" aria-label="Days">
            {WEEKDAYS_LONG.map((name, d) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                aria-pressed={form.weekdays.includes(d)}
                onClick={() => toggleDay(d)}
              >
                {name[0]}
              </button>
            ))}
          </div>
          <p>{habitDaysCount(form.weekdays)}</p>
        </FormGroup>

        <FormGroup title="Part of day">
          <Segmented
            label="Part of day"
            value={form.part}
            options={PART_KEYS.map((k) => ({ value: k, label: PART_NAMES[k] }))}
            onChange={(part) => set({ part })}
            className="[&>button]:px-0 [&>button]:whitespace-nowrap"
          />
        </FormGroup>

        <ChipGroup
          Group={FormGroup}
          name="Spheres"
          title="Spheres"
          items={spheres}
          ids={allSpheres ? list : sphereRow}
          chosen={form.spheres}
          open={allSpheres}
          onToggle={toggleSphere}
          onOpen={() => {
            if (allSpheres) setRow([]);
            else setList(chipList([...spheres.keys()], sphereRow));
            setAllSpheres((o) => !o);
          }}
        />

        <button
          type="button"
          data-slot="hf-project"
          aria-expanded={projectsOpen}
          onClick={() => setProjectsOpen((o) => !o)}
        >
          Project
          <span>
            <span>{project ? project.title.trim() || "Untitled" : "None"}</span>
            {projectsOpen ? <Icon name="chevronUp" size={13} stroke={1.55} /> : "›"}
          </span>
        </button>
        {projectsOpen ? (
          <div data-slot="hf-projects" role="group" aria-label="Project">
            {projects.length ? (
              projects.map((p) => (
                <Chip
                  key={p.id}
                  on={p.id === form.projectId}
                  onClick={() => set({ projectId: p.id === form.projectId ? null : p.id })}
                >
                  {p.title.trim() || "Untitled"}
                </Chip>
              ))
            ) : (
              <p>No active projects this year</p>
            )}
          </div>
        ) : null}

        <FormGroup title="In Today" name="In Today">
          <div data-slot="hf-today" inert>
            <HabitDayRow
              habit={toBoardHabit(
                { ...editing, ...draft, title: draft.title || "Habit name" },
                now,
              )}
              day={now}
              marks={ownMarks}
              onOpen={() => {}}
              onTap={() => {}}
              onStep={() => {}}
              onOpenMark={() => {}}
            />
          </div>
        </FormGroup>
      </SheetBody>
    </div>
  );
}

const FormGroup: typeof SheetGroup = ({ name, title, link, children }) => (
  <section data-slot="hf-group" aria-label={name}>
    <h4>
      <span>{title}</span>
      {link}
    </h4>
    {children}
  </section>
);

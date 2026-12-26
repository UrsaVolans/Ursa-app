// The sheet of a task, a habit, a day note or an idea (#625). An existing one can be turned into another kind (#694):
// its form then gives way to the form of that kind, and choosing the first kind again brings it back.
// Forms: task-sheet, habit-sheet, day-logs, ideas/idea-form. The switch and what it writes: turn-into.tsx.
import { useMemo, useState } from "react";
import { IdeaForm, type IdeaTarget } from "~/components/ideas/idea-form";
import { IdeaProject } from "~/components/ideas/idea-project";
import type { GrowingIdea } from "~/components/ideas/use-idea-growth";
import { DayLogForm, type DayLogTarget, type NoteTarget } from "~/components/today/day-logs";
import {
  HabitForm,
  type HabitFormState,
  type HabitSheetTarget,
  type HabitTarget,
} from "~/components/today/habit-sheet";
import {
  TaskSheetForm,
  type TaskSheetTarget,
  type TaskTarget,
} from "~/components/today/task-sheet";
import type { TurnProps, TurnSource } from "~/components/today/turn-into";
import { SheetFrame } from "~/components/ui/sheet";
import { today } from "~/lib/dates";
import type { EntryKind, EntrySeed } from "~/lib/turn-into";

type Entry =
  | { kind: "task"; target: TaskTarget }
  | { kind: "habit"; target: HabitTarget }
  | { kind: "note"; target: NoteTarget }
  | { kind: "idea"; target: IdeaTarget };

type SheetProps<T> = {
  target: T;
  onOpenChange: (open: boolean) => void;
  /** Opened over another sheet, which stays under it */
  onTop?: boolean;
};

export const TaskSheet = ({ target, ...props }: SheetProps<TaskSheetTarget>) => (
  <EntrySheet entry={target && { kind: "task", target }} {...props} />
);
export const HabitSheet = ({ target, ...props }: SheetProps<HabitSheetTarget>) => (
  <EntrySheet entry={target && { kind: "habit", target }} {...props} />
);
export const DayLogSheet = ({ target, ...props }: SheetProps<DayLogTarget>) => (
  <EntrySheet entry={target && { kind: "note", target }} {...props} />
);

/** "→ Project" of an idea opens "New project" in place of its sheet. */
export function IdeaSheet({ target, ...props }: SheetProps<IdeaTarget | null>) {
  const [project, setProject] = useState<GrowingIdea | null>(null);
  // The target is an object made on every render: the same idea must not open anew
  const id = target?.mode === "edit" ? target.id : null;
  const entry = useMemo<Entry | null>(
    () => (id ? { kind: "idea", target: { mode: "edit", id } } : null),
    [id],
  );
  return (
    <>
      <EntrySheet entry={entry} onProject={setProject} {...props} />
      <IdeaProject idea={project} onClose={() => setProject(null)} />
    </>
  );
}

type Shown = {
  /** Every opening and every change of the kind starts a form anew */
  n: number;
  entry: Entry;
  turned?: { kind: EntryKind; seed: EntrySeed; source: TurnSource };
  kept?: HabitFormState;
};

/** An entry of another kind starts today. */
function newEntry(kind: EntryKind): Entry {
  const day = today();
  if (kind === "task") return { kind, target: { mode: "new", day, date: day } };
  if (kind === "idea") return { kind, target: { mode: "new" } };
  return { kind, target: { mode: "new", day } };
}

function EntrySheet({
  entry,
  onOpenChange,
  onTop,
  onProject,
}: {
  entry: Entry | null;
  onOpenChange: (open: boolean) => void;
  onTop?: boolean;
  onProject?: (idea: GrowingIdea) => void;
}) {
  // The content stays while the sheet slides away
  const [shown, setShown] = useState<Shown | null>(null);
  const [opened, setOpened] = useState<Entry["target"] | null>(null);
  const target = entry?.target ?? null;
  if (target !== opened) {
    setOpened(target);
    if (entry) setShown({ n: (shown?.n ?? 0) + 1, entry });
  }

  const onTurn: TurnProps["onTurn"] = (kind, seed, source) => {
    if (!shown || !source) return;
    const n = shown.n + 1;
    if (kind === source.kind) setShown({ n, entry: shown.entry, kept: source.kept });
    else setShown({ n, entry: shown.entry, turned: { kind, seed, source } });
  };

  const form = () => {
    if (!shown) return null;
    const { n, turned, kept } = shown;
    const now = turned ? newEntry(turned.kind) : shown.entry;
    const props = {
      turn: { source: turned?.source, seed: turned?.seed, kept, onTurn },
      onClose: () => onOpenChange(false),
    };
    if (now.kind === "task") return <TaskSheetForm key={n} target={now.target} {...props} />;
    if (now.kind === "habit") return <HabitForm key={n} target={now.target} {...props} />;
    if (now.kind === "idea")
      return <IdeaForm key={n} target={now.target} onProject={onProject} {...props} />;
    return <DayLogForm key={n} target={now.target} {...props} />;
  };
  const kind = shown?.turned?.kind ?? shown?.entry.kind;

  return (
    <SheetFrame
      open={entry !== null}
      onOpenChange={onOpenChange}
      onTop={onTop}
      split
      className={kind === "note" || kind === "idea" ? undefined : "max-h-sheet-task"}
    >
      {form()}
    </SheetFrame>
  );
}

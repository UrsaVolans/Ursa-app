// Task, Habit or Note (#694): the title of the sheet of an existing entry is a switch. Another kind
// opens its own form in the same sheet, filled in; nothing is written before "Save".
// The forms follow each other in entry-sheet.tsx; rules: lib/turn-into.ts.
import { useQueryClient } from "@tanstack/react-query";
import { Icon } from "~/components/icons/icon";
import type { HabitFormState } from "~/components/today/habit-sheet";
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "~/components/ui/menu";
import { toast } from "~/components/ui/toast";
import { turnBackFn, turnIntoFn } from "~/data/server-fns";
import { collectionQuery, CONFLICT_TEXT, useCloud } from "~/data/use-data";
import { taskSpheresQuery } from "~/data/use-today-board";
import { type EntryKind, type EntrySeed, KIND_COLL, KIND_NAMES } from "~/lib/turn-into";
import type { EntryRecord } from "~/server/turn-into";

/** The entry that is being turned into another kind, as it was when the switch was used. */
export type TurnSource = {
  kind: EntryKind;
  entry: EntryRecord;
  knownUpdatedAt: Date;
  /** Changes of a habit form, for the way back; a task and a note keep theirs themselves */
  kept?: HabitFormState;
  /** Drop the unsaved changes of that entry */
  forget: () => void;
};

/** What each of the three forms gets from the sheet around it. */
export type TurnProps = {
  /** The form is filled in from this entry, which "Save" replaces */
  source?: TurnSource;
  seed?: EntrySeed;
  kept?: HabitFormState;
  onTurn: (kind: EntryKind, seed: EntrySeed, source: TurnSource | null | undefined) => void;
};

/** Writes the new entry and leaves the old one; true once the server has both. */
export type TurnWrite = (made: EntryRecord, taskSphereIds?: string[]) => Promise<boolean>;

export function useTurnInto(source: TurnSource | undefined): TurnWrite | null {
  const qc = useQueryClient();
  const cloud = useCloud(["tasks", "habits", "dayLogs"]);
  if (!source) return null;

  const refresh = () =>
    Promise.all(
      [
        ...Object.values(KIND_COLL).map((coll) => collectionQuery(coll).queryKey),
        taskSpheresQuery.queryKey,
        ["day-time"],
        ["project-time"],
        ["time-range"],
      ].map((queryKey) => qc.invalidateQueries({ queryKey })),
    );

  const undo = async (made: EntryRecord, at: Date) => {
    const { entry } = source;
    try {
      const res = await turnBackFn({
        data: {
          made: { coll: made.coll, id: made.record.id, knownUpdatedAt: at },
          back: entry,
          backKnownUpdatedAt: at,
        },
      });
      await refresh();
      toast(res.ok ? "Restored" : CONFLICT_TEXT);
    } catch (e) {
      console.error(e);
      toast("Not restored. Check the connection.");
    }
  };

  return async (made, taskSphereIds = []) => {
    if (!cloud.ok) return false;
    const { entry, knownUpdatedAt } = source;
    const res = await turnIntoFn({
      data: {
        from: { coll: entry.coll, id: entry.record.id, knownUpdatedAt },
        made,
        taskSphereIds,
      },
    });
    await refresh();
    if (!res.ok) {
      toast(CONFLICT_TEXT);
      return false;
    }
    const to = (Object.keys(KIND_COLL) as EntryKind[]).find((k) => KIND_COLL[k] === made.coll)!;
    toast(`${KIND_NAMES[source.kind]} turned into a ${to}`, {
      action: { label: "Undo", run: () => void undo(made, res.at) },
    });
    return true;
  };
}

export function KindSwitch({
  kind,
  timing = false,
  onKind,
}: {
  kind: EntryKind;
  /** The entry has a timer, running or paused */
  timing?: boolean;
  onKind: (kind: EntryKind) => void;
}) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <button type="button" data-slot="kind" aria-label={`${KIND_NAMES[kind]}, change the kind`}>
          {KIND_NAMES[kind]}
          <Icon name="swap" size={16} stroke={1.55} />
        </button>
      </MenuTrigger>
      <MenuContent label="Kind" align="center">
        <MenuRadioGroup value={kind} onValueChange={(k) => k !== kind && onKind(k as EntryKind)}>
          {(Object.keys(KIND_NAMES) as EntryKind[]).map((k) => (
            <MenuRadioItem key={k} value={k} disabled={timing && k !== kind}>
              <span>
                {KIND_NAMES[k]}
                {timing && k !== kind ? <small>Stop the timer first</small> : null}
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

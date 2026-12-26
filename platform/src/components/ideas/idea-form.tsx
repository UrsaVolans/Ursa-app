// The form of one idea (#625): the whole text, "→ Task" and "→ Project" beside it. Used in the sheet
// of an entry (today/entry-sheet.tsx) and for an entry of another kind that turns into an idea.
// Target: docs/design-reference.md, "Idea catcher". Look: styles/ideas.css over the note editor.
import { useEffect, useRef, useState } from "react";
import { type GrowingIdea, useIdeaGrowth } from "~/components/ideas/use-idea-growth";
import { KindSwitch, type TurnProps, useTurnInto } from "~/components/today/turn-into";
import { Button } from "~/components/ui/button";
import { GrowText } from "~/components/ui/field";
import { FormHead, SheetBody } from "~/components/ui/sheet";
import { SaveErrorStrip } from "~/components/ui/state";
import { toast } from "~/components/ui/toast";
import { useSheetSave } from "~/components/ui/use-sheet-save";
import { draftOf, useCollection, useRecords } from "~/data/use-data";
import { today } from "~/lib/dates";
import { dayMonth, dayMonthYear } from "~/lib/format";
import { newId } from "~/lib/id";
import { EMPTY_SEED, type EntryKind, seedText, textSeed } from "~/lib/turn-into";

export type IdeaTarget = { mode: "new" } | { mode: "edit"; id: string };

/** Changes left by a pull down or a tap outside; laid over the idea when it is opened again. */
const drafts = new Map<string, string>();

export function IdeaForm({
  target,
  turn,
  onProject,
  onClose,
}: {
  target: IdeaTarget;
  turn: TurnProps;
  /** "→ Project": the sheet gives way to "New project" */
  onProject?: (idea: GrowingIdea) => void;
  onClose: () => void;
}) {
  const { source, seed } = turn;
  const rows = useCollection("ideas").data ?? [];
  const ideas = useRecords("ideas");
  const id = target.mode === "edit" ? target.id : null;
  const found = id ? rows.find((r) => r.id === id) : undefined;
  // A deleted idea stays in the sheet while it slides away
  const [known, setKnown] = useState(found);
  if (found && found !== known) setKnown(found);
  const editing = found ?? known;

  const [changed, setChanged] = useState<string | undefined>(() =>
    id ? drafts.get(id) : undefined,
  );
  const text = changed ?? editing?.text ?? (seed ? seedText(seed) : "");
  const trimmed = text.trim();
  const finished = useRef(false);
  useEffect(() => {
    if (!id) return;
    if (finished.current || changed === undefined) drafts.delete(id);
    else drafts.set(id, changed);
  }, [id, changed]);
  /** Saved, cancelled or deleted: nothing is kept for the next opening */
  const finish = () => {
    finished.current = true;
    if (id) drafts.delete(id);
    source?.forget();
    onClose();
  };

  const sheetSave = useSheetSave();
  const turnInto = useTurnInto(source);
  const toTask = useIdeaGrowth();
  // One id for the whole sheet: trying again cannot make a second idea
  const [madeId] = useState(newId);

  /** The text on the screen goes to the server first, whatever comes next. */
  const saveText = async () =>
    !editing || trimmed === editing.text
      ? true
      : ideas.saveAsync({ id: editing.id, text: trimmed }, { silent: true });

  const onSave = async () => {
    if (!trimmed) return;
    if (turnInto) {
      const record = { id: madeId, day: today(), text: trimmed };
      if (await sheetSave.run(() => turnInto({ coll: "ideas", record }))) finish();
      return;
    }
    const isChanged = trimmed !== editing?.text;
    if (!(await sheetSave.run(saveText))) return;
    if (isChanged) toast("Idea updated");
    finish();
  };
  const onTask = async () => {
    if (!trimmed || !editing) return;
    if (await sheetSave.run(async () => (await saveText()) && (await toTask(editing.id)))) finish();
  };
  const onNewProject = async () => {
    if (!trimmed || !editing) return;
    if (!(await sheetSave.run(saveText))) return;
    finish();
    onProject?.({ id: editing.id, text: trimmed });
  };

  // Deleted at once; "Undo" brings it back as a copy with the same day and text, as a day note
  const onDelete = () => {
    if (!editing) return;
    const { deletedAt: _d, createdAt: _c, updatedAt: _u, ...was } = editing;
    finish();
    ideas.remove(editing.id);
    toast("Idea deleted", {
      action: {
        label: "Undo",
        run: () => {
          ideas.save({ ...was, id: newId() });
          toast("Restored");
        },
      },
    });
  };

  /** The other form takes the text; the idea itself is not touched yet. */
  const turnTo = (kind: EntryKind) =>
    turn.onTurn(
      kind,
      { ...(seed ?? EMPTY_SEED), ...textSeed(text) },
      source ??
        (editing && {
          kind: "idea",
          entry: { coll: "ideas", record: draftOf<"ideas">(editing) },
          knownUpdatedAt: editing.updatedAt,
          forget: () => void (id && drafts.delete(id)),
        }),
    );

  const off = !trimmed || sheetSave.busy;
  const caught =
    editing &&
    (editing.day.slice(0, 4) === today().slice(0, 4)
      ? dayMonth(editing.day)
      : dayMonthYear(editing.day));

  return (
    <div data-slot="idea-ed" className="flex min-h-0 flex-1 flex-col">
      <FormHead
        title={<KindSwitch kind="idea" onKind={turnTo} />}
        onCancel={finish}
        onSave={() => void onSave()}
        disabled={off}
      />
      <SheetBody className="pt-0">
        {sheetSave.failed ? <SaveErrorStrip /> : null}
        {caught ? <p data-slot="idea-caught">Caught {caught}</p> : null}
        <GrowText
          className="note-field"
          maxLength={2000}
          aria-label="Idea"
          placeholder="What’s on your mind?"
          value={text}
          onChange={(e) => setChanged(e.target.value)}
        />
        {editing ? (
          <>
            <div data-slot="idea-acts">
              <Button variant="ghost" disabled={off} onClick={() => void onTask()}>
                → Task
              </Button>
              <Button variant="ghost" disabled={off} onClick={() => void onNewProject()}>
                → Project
              </Button>
            </div>
            <button type="button" data-slot="note-delete" onClick={onDelete}>
              Delete idea
            </button>
          </>
        ) : null}
      </SheetBody>
    </div>
  );
}

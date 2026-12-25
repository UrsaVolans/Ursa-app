// Notes of a day: the block under the list on Today and the note editor, a sheet of one note with
// its time (also used by Notes). Look of the editor: styles/sheets.css.
import { SaveErrorStrip } from "~/components/ui/state";
import { useSheetSave } from "~/components/ui/use-sheet-save";
import { useEffect, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { GrowText } from "~/components/ui/field";
import { FormHead, SheetBody, SheetFrame } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { useCollection, useRecords } from "~/data/use-data";
import { clockTime, type Day, today } from "~/lib/dates";
import { dayLogsOf, newNoteTime } from "~/lib/day-logs";
import { newId } from "~/lib/id";

export type DayLogTarget = null | { mode: "new"; day: Day } | { mode: "edit"; id: string };

/** The last block of the list: every note of the day in full, the newest first. */
export function DayLogs({
  day,
  onOpen,
  onNew,
}: {
  day: Day;
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  const { data, isLoading } = useCollection("dayLogs");
  const logs = dayLogsOf(data ?? [], day).reverse();
  return (
    <section data-slot="daylogs" aria-label="Day notes">
      <div data-slot="daylogs-head">
        <h2 data-slot="part-name">Day notes</h2>
        <button type="button" data-slot="daylog-new" aria-label="Add note" onClick={onNew}>
          + Note
        </button>
      </div>
      {logs.map((l) => (
        <button key={l.id} type="button" data-slot="daylog" onClick={() => onOpen(l.id)}>
          <time>{l.time}</time>
          <span>{l.text}</span>
        </button>
      ))}
      {!logs.length && !isLoading ? (
        <p data-slot="daylogs-none">
          {day === today() ? "No notes for today yet." : "No notes for this day."}
        </p>
      ) : null}
    </section>
  );
}

export function DayLogSheet({
  target,
  onOpenChange,
}: {
  target: DayLogTarget;
  onOpenChange: (open: boolean) => void;
}) {
  // The content stays while the sheet slides away; every opening starts anew
  const [shown, setShown] = useState<{ target: Target; n: number } | null>(null);
  if (target && target !== shown?.target) setShown({ target, n: (shown?.n ?? 0) + 1 });

  return (
    <SheetFrame open={target !== null} onOpenChange={onOpenChange} split>
      {shown ? (
        <DayLogForm key={shown.n} target={shown.target} onClose={() => onOpenChange(false)} />
      ) : null}
    </SheetFrame>
  );
}

type Target = Exclude<DayLogTarget, null>;
type Draft = { time?: string; text?: string };

/** Changes left by a pull down or a tap outside; laid over the note when it is opened again. */
const drafts = new Map<string, Draft>();

const VALID_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function DayLogForm({ target, onClose }: { target: Target; onClose: () => void }) {
  const rows = useCollection("dayLogs").data ?? [];
  const logs = useRecords("dayLogs");
  const found = target.mode === "edit" ? rows.find((r) => r.id === target.id) : undefined;
  // A deleted note stays in the sheet while it slides away
  const [known, setKnown] = useState(found);
  if (found && found !== known) setKnown(found);
  const editing = found ?? known;
  const isNew = target.mode === "new";

  const draftKey = target.mode === "new" ? `new:${target.day}` : `edit:${target.id}`;
  const [changes, setChanges] = useState<Draft>(() => drafts.get(draftKey) ?? {});
  // A new note takes the current time, also on another day
  const [openedAt] = useState(() => clockTime());
  const time = changes.time ?? editing?.time ?? openedAt;
  const text = changes.text ?? editing?.text ?? "";
  const [timeOpen, setTimeOpen] = useState(false);

  const finished = useRef(false);
  useEffect(() => {
    if (finished.current || !Object.keys(changes).length) drafts.delete(draftKey);
    else drafts.set(draftKey, changes);
  }, [draftKey, changes]);
  /** Saved, cancelled or deleted: nothing is kept for the next opening */
  const finish = () => {
    finished.current = true;
    drafts.delete(draftKey);
    onClose();
  };

  // The keyboard opens with a new note once the sheet has come up; a saved note opens without it
  const textRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!isNew) return;
    const t = window.setTimeout(() => textRef.current?.focus(), 320);
    return () => window.clearTimeout(t);
  }, [isNew]);

  const trimmed = text.trim();
  const sheetSave = useSheetSave();
  // One id for the whole sheet: trying again cannot make a second note
  const [madeId] = useState(newId);
  const onSave = async () => {
    if (!trimmed) return;
    const changed = editing && (trimmed !== editing.text || time !== editing.time);
    const patch =
      target.mode === "new"
        ? { id: madeId, day: target.day, time, text: trimmed }
        : changed
          ? { id: editing.id, text: trimmed, time }
          : null;
    if (patch) {
      if (!(await sheetSave.run(() => logs.saveAsync(patch, { silent: true })))) return;
      toast(target.mode === "new" ? "Note saved" : "Note updated");
    }
    finish();
  };

  // Deleted at once; "Undo" brings it back as a copy with the same day, time and text — the server
  // does not un-delete day log records.
  const onDelete = () => {
    if (!editing) return;
    const { id, day, time: was, text: wasText } = editing;
    finish();
    logs.remove(id);
    toast("Note deleted", {
      action: {
        label: "Undo",
        run: () => {
          logs.save({ id: newId(), day, time: was, text: wasText });
          toast("Restored");
        },
      },
    });
  };

  const label = target.mode === "new" ? newNoteTime(target.day, today(), time) : time;

  return (
    <div data-slot="daylog-ed" className="flex min-h-0 flex-1 flex-col">
      <FormHead
        title={
          <button
            type="button"
            data-slot="note-time"
            aria-expanded={timeOpen}
            onClick={() => setTimeOpen((open) => !open)}
          >
            {label}
            <Icon name="chevronDown" size={14} stroke={1.8} />
          </button>
        }
        onCancel={finish}
        onSave={() => void onSave()}
        disabled={!trimmed || sheetSave.busy}
      />
      <SheetBody className="pt-0">
        {sheetSave.failed ? <SaveErrorStrip /> : null}
        <div data-slot="note-time-fold" data-open={timeOpen ? "" : undefined} inert={!timeOpen}>
          <label data-slot="note-time-row">
            <span>Note time</span>
            <input
              type="time"
              value={time}
              onChange={(e) => {
                // An emptied field keeps the time it had
                if (VALID_TIME.test(e.target.value))
                  setChanges((was) => ({ ...was, time: e.target.value }));
              }}
              // The picker is closed: the time is chosen
              onBlur={() => changes.time !== undefined && setTimeOpen(false)}
              onKeyDown={(e) => e.key === "Enter" && setTimeOpen(false)}
            />
          </label>
        </div>
        <GrowText
          ref={textRef}
          className="note-field"
          maxLength={2000}
          aria-label="Note text"
          placeholder="What happened or came to mind?"
          value={text}
          onChange={(e) => setChanges((was) => ({ ...was, text: e.target.value }))}
        />
        {target.mode === "edit" ? (
          <button type="button" data-slot="note-delete" onClick={onDelete}>
            Delete note
          </button>
        ) : null}
      </SheetBody>
    </div>
  );
}

// Notes of a day: the block under the list on Today and the sheet of one note with its time.
import { Dialog } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Button, Round } from "~/components/ui/button";
import { Textarea } from "~/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { Segmented } from "~/components/ui/segmented";
import { SheetFrame } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { useCollection, useRecords } from "~/data/use-data";
import { clockTime, type Day, today } from "~/lib/dates";
import { dayLogsOf } from "~/lib/day-logs";
import { newId } from "~/lib/id";

/** What to create from "+" on Today — shared switcher across the three sheets. */
export type CreateKind = "task" | "habit" | "note";

export const CREATE_KINDS: { value: CreateKind; label: string }[] = [
  { value: "task", label: "Task" },
  { value: "habit", label: "Habit" },
  { value: "note", label: "Note" },
];

/** Draft values from the task or habit sheet, preserved when switching back. */
export type CreatePreset = {
  title: string;
  part?: "morning" | "day" | "evening" | "any";
  sphereIds?: string[];
  projectId?: string | null;
};

export type DayLogTarget =
  | null
  | ({ mode: "new"; day: Day } & Partial<CreatePreset>)
  | { mode: "edit"; id: string };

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
  onSwitchKind,
}: {
  target: DayLogTarget;
  onOpenChange: (open: boolean) => void;
  /** Switch from "Note" to "Task" or "Habit" when creating. */
  onSwitchKind?: (kind: Exclude<CreateKind, "note">, preset: CreatePreset) => void;
}) {
  const open = target !== null;
  return (
    <SheetFrame open={open} onOpenChange={onOpenChange}>
      {target ? (
        <DayLogForm
          key={target.mode === "edit" ? `edit:${target.id}` : `new:${target.day}`}
          target={target}
          onClose={() => onOpenChange(false)}
          onSwitchKind={onSwitchKind}
        />
      ) : null}
    </SheetFrame>
  );
}

const VALID_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function DayLogForm({
  target,
  onClose,
  onSwitchKind,
}: {
  target: Exclude<DayLogTarget, null>;
  onClose: () => void;
  onSwitchKind?: (kind: Exclude<CreateKind, "note">, preset: CreatePreset) => void;
}) {
  const rows = useCollection("dayLogs").data ?? [];
  const logs = useRecords("dayLogs");
  const editing = target.mode === "edit" ? rows.find((r) => r.id === target.id) : undefined;

  const [text, setText] = useState(
    target.mode === "new" ? (target.title ?? "") : (editing?.text ?? ""),
  );
  const [time, setTime] = useState(
    target.mode === "new" ? clockTime() : (editing?.time ?? clockTime()),
  );

  const isNew = target.mode === "new";
  const trimmed = text.trim();
  const safeTime = VALID_TIME.test(time) ? time : (editing?.time ?? clockTime());
  const canSave = Boolean(trimmed);

  // Focus input once on opening a new note after the sheet slide-in finishes (matches task sheet).
  const textRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!isNew) return;
    const t = window.setTimeout(() => textRef.current?.focus(), 320);
    return () => window.clearTimeout(t);
  }, [isNew]);

  const onSave = () => {
    if (!canSave) return;
    if (target.mode === "new") {
      logs.save({ id: newId(), day: target.day, time: safeTime, text: trimmed });
      toast("Note added");
    } else if (editing) {
      if (trimmed !== editing.text || safeTime !== editing.time) {
        logs.save({ id: editing.id, text: trimmed, time: safeTime });
        toast("Saved");
      }
    }
    onClose();
  };

  // Delete immediately with "Restore" in the toast (Variant 2): restores as a copy with the
  // same day, time, and text — the server does not un-delete day log records.
  const onDelete = () => {
    if (!editing) return;
    onClose();
    const { day, time: wasTime, text: was } = editing;
    logs.remove(editing.id);
    toast("Note deleted", {
      action: {
        label: "Restore",
        run: () => logs.save({ id: newId(), day, time: wasTime, text: was }),
      },
    });
  };

  return (
    <div data-slot="daylog-ed">
      <div className="mb-sp-7 flex items-center gap-sp-4">
        <Dialog.Title asChild>
          <h3 data-grab className="m-0 flex-1 text-h2 font-bold tracking-[-0.015em]">
            {editing ? "Note" : "New note"}
          </h3>
        </Dialog.Title>
        {editing ? (
          <Menu>
            <MenuTrigger asChild>
              <Round size="sm" aria-label="More" aria-haspopup="menu">
                <Icon name="more" size={20} />
              </Round>
            </MenuTrigger>
            <MenuContent label="More" align="end">
              <MenuItem danger onSelect={onDelete}>
                <Icon name="trash" size={20} />
                <span>Delete</span>
              </MenuItem>
            </MenuContent>
          </Menu>
        ) : null}
        <Button
          type="button"
          className="min-h-btn-m w-auto px-sp-7"
          disabled={!canSave}
          onClick={onSave}
        >
          Done
        </Button>
        <Dialog.Close asChild>
          <Round aria-label="Close">
            <Icon name="close" size={18} stroke={2} />
          </Round>
        </Dialog.Close>
      </div>

      {isNew && onSwitchKind ? (
        <div className="mb-sp-7" data-slot="kindsw">
          <Segmented
            label="What to create"
            value="note"
            onChange={(v) => {
              if (v === "note") return;
              onSwitchKind(v, {
                title: trimmed,
                part: target.part,
                sphereIds: target.sphereIds,
                projectId: target.projectId,
              });
            }}
            options={CREATE_KINDS}
          />
        </div>
      ) : null}

      <div data-slot="daylog-meta" className="mb-sp-5 flex items-center gap-sp-4">
        <label data-slot="daylog-time-wrap">
          <span className="text-small text-ink3">Time</span>
          <input
            type="time"
            data-slot="daylog-time-input"
            aria-label="Note time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </label>
      </div>

      <Textarea
        ref={textRef}
        rows={3}
        placeholder="Note"
        maxLength={2000}
        aria-label="Note text"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </div>
  );
}

// Day notes (#48, #169 A): subtle "Day notes" section below the list (with quiet Photo of the day
// thumbnail when set) and a pure Note sheet (+ -> Note) with editable time and Undo on delete.
import { Dialog } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { AddButton } from "~/components/ui/add-button";
import { Button, Round } from "~/components/ui/button";
import { Textarea } from "~/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { Segmented } from "~/components/ui/segmented";
import { SheetFrame } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { useCollection, useRecords } from "~/data/use-data";
import { useDayPhotoId, useDayPhotoSrc } from "~/data/use-day-photos";
import { clockTime, type Day } from "~/lib/dates";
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

/** Quiet thumbnail card for the day's photo inside Day notes blocks. */
function DayPhotoThumb({ day, onOpenPhoto }: { day: Day; onOpenPhoto?: () => void }) {
  const photoId = useDayPhotoId(day);
  const photoSrc = useDayPhotoSrc(photoId);
  if (!photoId) return null;
  return (
    <button
      type="button"
      data-slot="daylog-photo"
      data-photo-id={photoId}
      aria-label="Open photo of the day"
      onClick={onOpenPhoto}
    >
      {photoSrc ? (
        <img src={photoSrc} alt="Photo of the day" />
      ) : (
        <span data-slot="daylog-photo-loading">
          <Icon name="camera" size={20} />
        </span>
      )}
    </button>
  );
}

/** Section below the list (or full-screen Notes filter view when `full` is set). */
export function DayLogs({
  day,
  hidden,
  full,
  onOpen,
  onOpenPhoto,
  onNewNote,
}: {
  day: Day;
  hidden?: boolean;
  full?: boolean;
  onOpen: (id: string) => void;
  onOpenPhoto?: () => void;
  onNewNote?: () => void;
}) {
  const logs = dayLogsOf(useCollection("dayLogs").data ?? [], day);
  const photoId = useDayPhotoId(day);
  if (hidden) return null;
  if (!full && !logs.length && !photoId) return null;
  return (
    <section data-slot="daylogs" data-full={full ? "" : undefined} aria-label="Day notes">
      <p data-slot="daylogs-title">Day notes</p>
      {photoId ? <DayPhotoThumb day={day} onOpenPhoto={onOpenPhoto} /> : null}
      {logs.map((l) => (
        <button key={l.id} type="button" data-slot="daylog" onClick={() => onOpen(l.id)}>
          <span data-slot="daylog-time">{l.time}</span>
          <span data-slot="daylog-text">{l.text}</span>
        </button>
      ))}
      {full && !logs.length && !photoId ? (
        <p className="m-0 py-sp-5 text-small text-ink3">No notes for this day yet.</p>
      ) : null}
      {full && onNewNote ? (
        <div className="mt-sp-4">
          <AddButton onClick={onNewNote}>Add note</AddButton>
        </div>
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
            <MenuContent label="More" size="s" align="end">
              <MenuItem danger onSelect={onDelete}>
                <Icon name="trash" size={20} />
                <span>Delete</span>
              </MenuItem>
            </MenuContent>
          </Menu>
        ) : null}
        <Button
          type="button"
          className="min-h-btn-m w-auto bg-sel px-sp-7 text-sel-ink"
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

// Day notes (#48) and Photo of the day (#467): subtle "Day notes" section below the day total,
// "Notes" filter view, and the Note sheet (+ -> Note) supporting text, photo of the day, or both.
import { useEffect, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Button, Round } from "~/components/ui/button";
import { Textarea } from "~/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { Segmented } from "~/components/ui/segmented";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { useCollection, useRecords } from "~/data/use-data";
import { useDayPhotoId, useDayPhotoSrc, useSaveDayPhoto } from "~/data/use-day-photos";
import { shrinkCover } from "~/lib/cover";
import { clockTime, type Day } from "~/lib/dates";
import { dayLogsOf, firstLine, hasMore } from "~/lib/day-logs";
import { MAX_DAY_PHOTO_DATA } from "~/lib/day-photos";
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

/** Section below the day total: quiet photo of the day (if any) and "HH:MM text" rows; hidden when empty. */
export function DayLogs({
  day,
  hidden,
  onOpen,
  onOpenPhoto,
}: {
  day: Day;
  hidden?: boolean;
  onOpen: (id: string) => void;
  onOpenPhoto?: () => void;
}) {
  const logs = dayLogsOf(useCollection("dayLogs").data ?? [], day);
  const photoId = useDayPhotoId(day);
  if (hidden || (!logs.length && !photoId)) return null;
  return (
    <section data-slot="daylogs" aria-label="Day notes">
      <p data-slot="daylogs-title">Day notes</p>
      {photoId ? <DayPhotoThumb day={day} onOpenPhoto={onOpenPhoto} /> : null}
      {logs.map((l) => (
        <button key={l.id} type="button" data-slot="daylog" onClick={() => onOpen(l.id)}>
          <span data-slot="daylog-time">{l.time}</span>
          <span data-slot="daylog-text">{l.text}</span>
        </button>
      ))}
    </section>
  );
}

/**
 * "Notes" filter on Today (Variant 2): shows day notes and photo of the day instead of tasks and habits.
 * Section header matches day parts with "+"; rows show time and first line; tap opens note sheet.
 */
export function DayNotesList({
  day,
  onOpen,
  onNew,
  onOpenPhoto,
}: {
  day: Day;
  onOpen: (id: string) => void;
  onNew: () => void;
  onOpenPhoto?: () => void;
}) {
  const logs = dayLogsOf(useCollection("dayLogs").data ?? [], day);
  const photoId = useDayPhotoId(day);
  return (
    <div data-slot="parts" data-mode="notes">
      <div data-slot="part" data-g="notes">
        <div data-slot="parthead">
          <h2>
            DAY NOTES
            <span data-slot="count">{logs.length || ""}</span>
          </h2>
          <Round size="m" data-slot="part-new" aria-label="New note" onClick={onNew}>
            <Icon name="plus" size={18} stroke={2} />
          </Round>
        </div>
        {photoId ? (
          <div data-slot="daynotes-photo">
            <DayPhotoThumb day={day} onOpenPhoto={onOpenPhoto} />
          </div>
        ) : null}
        {logs.length ? (
          <div data-slot="daynotes" role="list">
            {logs.map((l) => (
              <button
                key={l.id}
                type="button"
                role="listitem"
                data-slot="daynote"
                onClick={() => onOpen(l.id)}
              >
                <span data-slot="daylog-time">{l.time}</span>
                <span data-slot="daynote-text">
                  {firstLine(l.text)}
                  {hasMore(l.text) ? "…" : ""}
                </span>
                <Icon name="chevronDown" size={16} className="-rotate-90 text-ink3" />
              </button>
            ))}
          </div>
        ) : !photoId ? (
          <p data-slot="nowhint">No notes for this day — add with “+”</p>
        ) : null}
      </div>
    </div>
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
  const editing = target?.mode === "edit";
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={editing ? "Note" : "New note"}>
      {target ? (
        <DayLogForm
          key={target.mode === "edit" ? `edit:${target.id}` : `new:${target.day}`}
          target={target}
          onClose={() => onOpenChange(false)}
          onSwitchKind={onSwitchKind}
        />
      ) : null}
    </Sheet>
  );
}

type PhotoDraft = { kind: "keep" } | { kind: "set"; data: string } | { kind: "remove" };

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
  const { savePhoto } = useSaveDayPhoto();
  const editing = target.mode === "edit" ? rows.find((r) => r.id === target.id) : undefined;
  const targetDay = target.mode === "new" ? target.day : (editing?.day ?? null);
  const existingPhotoId = useDayPhotoId(targetDay ?? "2000-01-01");
  const existingPhotoSrc = useDayPhotoSrc(targetDay ? existingPhotoId : null);

  const [text, setText] = useState(
    target.mode === "new" ? (target.title ?? "") : (editing?.text ?? ""),
  );
  const [photoDraft, setPhotoDraft] = useState<PhotoDraft>({ kind: "keep" });
  const [saving, setSaving] = useState(false);

  const isNew = target.mode === "new";
  const hasPhoto =
    isNew &&
    (photoDraft.kind === "set" || (photoDraft.kind === "keep" && Boolean(existingPhotoId)));
  const previewSrc =
    photoDraft.kind === "set"
      ? photoDraft.data
      : photoDraft.kind === "remove"
        ? null
        : existingPhotoSrc;
  const photoChanged =
    isNew &&
    (photoDraft.kind === "set" || (photoDraft.kind === "remove" && Boolean(existingPhotoId)));
  const trimmed = text.trim();
  const canSave = !saving && (isNew ? Boolean(trimmed) || photoChanged : Boolean(trimmed));

  // Focus input once on opening a new note after the sheet slide-in finishes (matches task sheet).
  const textRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!isNew) return;
    const t = window.setTimeout(() => textRef.current?.focus(), 320);
    return () => window.clearTimeout(t);
  }, [isNew]);

  const onPickPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = await shrinkCover(file);
      if (data.length > MAX_DAY_PHOTO_DATA) throw new Error("large-photo");
      setPhotoDraft({ kind: "set", data });
    } catch (error) {
      console.error("day-note-photo:", error instanceof Error ? error.message : "read");
      toast("Could not compress photo");
    }
  };

  const onSave = async () => {
    if (!canSave) return;
    if (target.mode === "new") {
      if (photoChanged) {
        setSaving(true);
        const ok = await savePhoto(target.day, photoDraft.kind === "set" ? photoDraft.data : null);
        setSaving(false);
        if (!ok) return;
      }
      if (trimmed) {
        logs.save({ id: newId(), day: target.day, time: clockTime(), text: trimmed });
        toast("Note added");
      } else if (photoChanged) {
        toast(photoDraft.kind === "set" ? "Photo saved" : "Photo removed");
      }
    } else if (editing) {
      if (trimmed !== editing.text) {
        logs.save({ id: editing.id, text: trimmed });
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
    const { day, time, text: was } = editing;
    logs.remove(editing.id);
    toast("Note deleted", {
      action: {
        label: "Restore",
        run: () => logs.save({ id: newId(), day, time, text: was }),
      },
    });
  };

  return (
    <div data-slot="daylog-ed">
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

      {editing ? (
        <div className="mb-sp-5 flex items-center gap-sp-5">
          <p data-slot="daylog-when" className="m-0 flex-1 text-small text-ink3">
            {editing.time}
          </p>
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
        </div>
      ) : null}

      <Textarea
        ref={textRef}
        rows={3}
        placeholder="Note"
        maxLength={2000}
        aria-label="Note text"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />

      {isNew ? (
        <div data-slot="daylog-photo-box">
          {hasPhoto ? (
            <>
              <div data-slot="daylog-photo-preview">
                {previewSrc ? (
                  <img src={previewSrc} alt="Photo of the day" />
                ) : (
                  <span>Loading photo…</span>
                )}
              </div>
              <div data-slot="daylog-photo-bar">
                <span>Photo of the day</span>
                <label data-slot="icbtn" title="Replace photo">
                  <Icon name="camera" size={20} stroke={1.8} />
                  <input
                    type="file"
                    accept="image/*"
                    aria-label="Upload photo of the day"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      void onPickPhoto(file);
                    }}
                  />
                </label>
                <button
                  type="button"
                  data-slot="icbtn"
                  aria-label="Remove photo of the day"
                  title="Remove photo"
                  onClick={() => setPhotoDraft({ kind: "remove" })}
                >
                  <Icon name="trash" size={20} stroke={1.8} />
                </button>
              </div>
            </>
          ) : (
            <label data-slot="daylog-photo-pick">
              <Icon name="camera" size={18} />
              <span>Photo of the day</span>
              <input
                type="file"
                accept="image/*"
                aria-label="Upload photo of the day"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  void onPickPhoto(file);
                }}
              />
            </label>
          )}
        </div>
      ) : null}

      <Button className="mt-sp-5 w-full" disabled={!canSave} onClick={() => void onSave()}>
        {saving ? "Saving…" : "Done"}
      </Button>
    </div>
  );
}

// Sheet of one note of a project: date, text, up to six photos, the pin, deleting.
// Target: docs/design-reference.md, "Project note". Look: styles/project-screen.css.
import { SaveErrorStrip } from "~/components/ui/state";
import { useSheetSave } from "~/components/ui/use-sheet-save";
import { useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { NotePhoto, PhotoViewer } from "~/components/projects/note-photo";
import { MonthPicker } from "~/components/today/month-picker";
import { Button } from "~/components/ui/button";
import { GrowText } from "~/components/ui/field";
import { FormHead, SheetBody, SheetFrame } from "~/components/ui/sheet";
import { useSheetGrow } from "~/components/ui/sheet-motion";
import { toast } from "~/components/ui/toast";
import type { SaveNoteInput } from "~/data/use-project-notes";
import { shrinkCover } from "~/lib/cover";
import { monthOf, today, type Day } from "~/lib/dates";
import { dayMonthYear } from "~/lib/format";
import { newId } from "~/lib/id";
import { monthGrid } from "~/lib/calendar";
import {
  MAX_NOTE_PHOTO_DATA,
  MAX_NOTE_PHOTOS,
  notePhotoIds,
  type ProjectNote,
} from "~/lib/project-notes";

export type NoteSheetTarget = null | { note: ProjectNote | null };

type Photo = { id: string; data?: string };
type Draft = { date: Day; text: string; photos: Photo[]; pin: boolean };

/** Changes left by a pull down or a tap outside; laid over the note when it is opened again. */
const drafts = new Map<string, Draft>();

export function ProjectNoteSheet({
  target,
  onClose,
  ...form
}: {
  target: NoteSheetTarget;
  projectId: string;
  pinned: ProjectNote | null;
  onSave: (input: SaveNoteInput, opts?: { silent?: boolean }) => Promise<boolean>;
  onDelete: (note: ProjectNote) => Promise<boolean>;
  onPin: (noteId: string | null) => boolean;
  onClose: () => void;
}) {
  // The content stays while the sheet slides away; every opening starts anew
  const [shown, setShown] = useState<{ target: NoteSheetTarget; n: number }>({
    target: null,
    n: 0,
  });
  if (target && target !== shown.target) setShown({ target, n: shown.n + 1 });

  return (
    <SheetFrame
      open={target !== null}
      onOpenChange={(open) => !open && onClose()}
      split
      className="max-h-sheet-task"
    >
      {shown.target ? (
        <NoteForm key={shown.n} note={shown.target.note} onClose={onClose} {...form} />
      ) : null}
    </SheetFrame>
  );
}

function NoteForm({
  note,
  projectId,
  pinned,
  onSave,
  onDelete,
  onPin,
  onClose,
}: {
  note: ProjectNote | null;
  projectId: string;
  pinned: ProjectNote | null;
  onSave: (input: SaveNoteInput, opts?: { silent?: boolean }) => Promise<boolean>;
  onDelete: (note: ProjectNote) => Promise<boolean>;
  onPin: (noteId: string | null) => boolean;
  onClose: () => void;
}) {
  const key = note?.id ?? `new:${projectId}`;
  const wasPinned = !!note && pinned?.id === note.id;
  const [form, setForm] = useState<Draft>(
    () =>
      drafts.get(key) ?? {
        date: note?.date ?? today(),
        text: note?.text ?? "",
        photos: note ? notePhotoIds(note).map((id) => ({ id })) : [],
        pin: wasPinned,
      },
  );
  const change = (patch: Partial<Draft>) =>
    setForm((prev) => {
      const next = { ...prev, ...patch };
      drafts.set(key, next);
      return next;
    });
  const [calendar, setCalendar] = useState(false);
  const [rows, setRows] = useState(() => monthGrid(monthOf(form.date)).rows);
  const sheetSave = useSheetSave();
  const { busy } = sheetSave;
  // One id for the whole sheet: trying again cannot make a second note
  const [madeId] = useState(newId);
  const [viewer, setViewer] = useState<string | null>(null);
  const body = useRef<HTMLDivElement>(null);
  useSheetGrow(body, [calendar && rows, form.photos.length > 0, form.pin].join());

  const close = () => {
    drafts.delete(key);
    onClose();
  };

  const save = async () => {
    const text = form.text.trim();
    if (!text || busy) return;
    const ids = form.photos.map((p) => p.id);
    const id = note?.id ?? madeId;
    const input = {
      note: {
        id,
        projectId,
        date: form.date,
        text,
        photoId: ids[0] ?? null,
        photoIds: ids.length ? ids : null,
      },
      knownUpdatedAt: note?.updatedAt ?? null,
      newPhotos: form.photos.flatMap((p) => (p.data ? [{ id: p.id, data: p.data }] : [])),
    };
    if (!(await sheetSave.run(() => onSave(input, { silent: true })))) return;
    // Pin or unpin only after the note itself is saved
    const pinOk = form.pin === wasPinned || onPin(form.pin ? id : null);
    if (pinOk) toast(form.pin ? "Saved and pinned" : "Saved to History");
    close();
  };

  const addPhotos = async (files: FileList | null) => {
    const added: Photo[] = [];
    for (const file of Array.from(files ?? [])) {
      try {
        const data = await shrinkCover(file);
        if (data.length > MAX_NOTE_PHOTO_DATA) throw new Error("large-photo");
        added.push({ id: newId(), data });
      } catch (error) {
        console.error("Note photo:", error instanceof Error ? error.message : "read");
        toast("Could not compress photo");
      }
    }
    if (!added.length) return;
    setForm((prev) => {
      const next = { ...prev, photos: [...prev.photos, ...added].slice(0, MAX_NOTE_PHOTOS) };
      drafts.set(key, next);
      return next;
    });
  };

  const replaces = form.pin && pinned && pinned.id !== note?.id ? pinned : null;

  return (
    <>
      <FormHead
        title={
          <button
            type="button"
            data-slot="pn-date"
            aria-expanded={calendar}
            onClick={() => setCalendar((v) => !v)}
          >
            {dayMonthYear(form.date)}
            <Icon name="chevronDown" size={14} stroke={1.55} />
          </button>
        }
        onCancel={close}
        onSave={() => void save()}
        disabled={!form.text.trim() || busy}
      />
      <SheetBody className="pt-0">
        {sheetSave.failed ? <SaveErrorStrip /> : null}
        <div ref={body} data-slot="pn-form">
          {calendar ? (
            <MonthPicker
              value={form.date}
              start={today()}
              onPick={(date) => {
                change({ date });
                setCalendar(false);
              }}
              onRows={setRows}
            />
          ) : null}
          <GrowText
            className="pn-text"
            aria-label="Note"
            placeholder="What happened? Paste a link here, too."
            maxLength={10_000}
            value={form.text}
            onChange={(e) => change({ text: e.target.value })}
          />
          {form.photos.length ? (
            <div data-slot="pn-photos">
              {form.photos.map((p) => (
                <div key={p.id}>
                  <NotePhoto photoId={p.id} data={p.data} onView={setViewer} />
                  <button
                    type="button"
                    data-slot="pn-remove"
                    aria-label="Remove this photo"
                    onClick={() => change({ photos: form.photos.filter((x) => x.id !== p.id) })}
                  >
                    <Icon name="close" size={12} stroke={2} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          <div data-slot="pn-tools">
            <Button asChild variant="ghost" className="w-auto">
              <label aria-disabled={form.photos.length >= MAX_NOTE_PHOTOS || undefined}>
                + Photo
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  aria-label="Add photo"
                  disabled={form.photos.length >= MAX_NOTE_PHOTOS}
                  onChange={(event) => {
                    const input = event.target;
                    void addPhotos(input.files).finally(() => {
                      input.value = "";
                    });
                  }}
                />
              </label>
            </Button>
            <button
              type="button"
              data-slot="pn-pin"
              aria-pressed={form.pin}
              onClick={() => change({ pin: !form.pin })}
            >
              Pin to project
              <i aria-hidden="true">
                {form.pin ? <Icon name="check" size={12} stroke={2.6} /> : null}
              </i>
            </button>
          </div>
          {replaces ? (
            <p data-slot="pn-hint">
              Replaces the pinned note from {dayMonthYear(replaces.date)}. It stays in History.
            </p>
          ) : null}
          {note ? (
            <button
              type="button"
              data-slot="pn-delete"
              onClick={() =>
                void onDelete(note).then((ok) => {
                  if (ok) close();
                })
              }
            >
              Delete note
            </button>
          ) : null}
        </div>
      </SheetBody>
      <PhotoViewer source={viewer} onClose={() => setViewer(null)} />
    </>
  );
}

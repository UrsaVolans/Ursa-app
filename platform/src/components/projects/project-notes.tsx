// Project notes feed and note sheet (P5.11 / #199). Photos are fetched lazily when visible.
import { Dialog } from "radix-ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { AddButton } from "~/components/ui/add-button";
import { Button, Round } from "~/components/ui/button";
import { confirm } from "~/components/ui/confirm";
import { Input, Textarea } from "~/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import {
  deleteProjectNoteFn,
  getProjectPhotoFn,
  listProjectNotesFn,
  saveProjectNoteFn,
} from "~/data/project-note-fns";
import { CONFLICT_TEXT, RELOAD_MS } from "~/data/use-data";
import { today } from "~/lib/dates";
import {
  MAX_NOTE_PHOTO_DATA,
  MAX_NOTE_PHOTOS,
  notePhotoIds,
  projectNoteDateText,
  sortProjectNotes,
  type ProjectNote,
  type ProjectNoteDraft,
} from "~/lib/project-notes";
import { newId } from "~/lib/id";
import { linkAutoTitle, linkSegments, linksInText } from "~/lib/links";
import { shrinkCover } from "~/lib/cover";

type NoteTarget = "new" | ProjectNote | null;
type SaveNoteInput = {
  note: ProjectNoteDraft;
  knownUpdatedAt: Date | null;
  newPhotos: { id: string; data: string }[];
};

function notesQuery(projectId: string) {
  return {
    queryKey: ["project-notes", projectId] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      listProjectNotesFn({
        data: { projectId },
        signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
      }),
    staleTime: RELOAD_MS,
    refetchOnWindowFocus: true,
    retry: false,
  };
}

export function ProjectNotesPanel({ projectId }: { projectId: string }) {
  const query = useQuery(notesQuery(projectId));
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<NoteTarget>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  const queryKey = notesQuery(projectId).queryKey;
  const notes = useMemo(
    () => sortProjectNotes(query.data ?? [], projectId),
    [query.data, projectId],
  );

  const save = async ({ note, knownUpdatedAt, newPhotos }: SaveNoteInput): Promise<boolean> => {
    const result = await saveProjectNoteFn({
      data: { note, knownUpdatedAt, newPhotos },
    });
    if (!result.ok) {
      if (result.code === "conflict") {
        queryClient.setQueryData<ProjectNote[]>(queryKey, (rows) =>
          sortProjectNotes(
            [...(rows ?? []).filter((row) => row.id !== result.record.id), result.record],
            projectId,
          ),
        );
        toast(CONFLICT_TEXT);
      } else {
        toast("Could not save note");
      }
      return false;
    }

    queryClient.setQueryData<ProjectNote[]>(queryKey, (rows) =>
      sortProjectNotes(
        [...(rows ?? []).filter((row) => row.id !== result.record.id), result.record],
        projectId,
      ),
    );
    toast(knownUpdatedAt ? "Saved" : "Note added");
    return true;
  };

  const remove = async (note: ProjectNote) => {
    const yes = await confirm({
      title: "Delete note?",
      text: "The note will leave the project feed. You can restore from a backup or file.",
      yes: "Delete",
      danger: true,
    });
    if (!yes) return;
    const result = await deleteProjectNoteFn({
      data: { id: note.id, knownUpdatedAt: note.updatedAt },
    });
    if (!result.ok) {
      if (result.code === "conflict" && result.record) {
        queryClient.setQueryData<ProjectNote[]>(queryKey, (rows) =>
          sortProjectNotes(
            [...(rows ?? []).filter((row) => row.id !== result.record!.id), result.record!],
            projectId,
          ),
        );
        toast(CONFLICT_TEXT);
      } else {
        toast("Could not delete note");
      }
      return;
    }
    queryClient.setQueryData<ProjectNote[]>(queryKey, (rows) =>
      (rows ?? []).filter((row) => row.id !== note.id),
    );
    toast("Note deleted");
  };

  const editing = target && target !== "new" ? target : null;

  return (
    <>
      <div data-slot="project-notes-feed">
        <AddButton
          className="pjnote-add"
          icon={<Icon name="plus" size={18} stroke={2} />}
          onClick={() => setTarget("new")}
        >
          Add a note…
        </AddButton>
        {query.isError && query.data === undefined ? (
          <p data-slot="project-notes-error">Could not load notes</p>
        ) : notes.length ? (
          notes.map((note) => (
            <ProjectNoteCard
              key={note.id}
              note={note}
              today={today()}
              onOpen={() => setTarget(note)}
              onDelete={() => void remove(note)}
              onViewPhoto={setViewer}
            />
          ))
        ) : query.isPending ? null : (
          <p data-slot="soon">No notes yet</p>
        )}
      </div>

      <Sheet
        open={target !== null}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        title={editing ? "Note" : "New note"}
      >
        {target !== null ? (
          <ProjectNoteForm
            key={editing?.id ?? "new-note"}
            projectId={projectId}
            note={editing}
            onClose={() => setTarget(null)}
            onSave={save}
          />
        ) : null}
      </Sheet>

      <ProjectPhotoViewer source={viewer} onOpenChange={(open) => !open && setViewer(null)} />
    </>
  );
}

function ProjectNoteCard({
  note,
  today: currentDay,
  onOpen,
  onDelete,
  onViewPhoto,
}: {
  note: ProjectNote;
  today: string;
  onOpen: () => void;
  onDelete: () => void;
  onViewPhoto: (data: string) => void;
}) {
  const parts = useMemo(() => linkSegments(note.text), [note.text]);
  return (
    <article
      data-slot="project-note-card"
      data-note-id={note.id}
      data-date={note.date}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
    >
      <div data-slot="project-note-top">
        <span data-slot="project-note-date">{projectNoteDateText(note.date, currentDay)}</span>
        <Menu>
          <MenuTrigger asChild>
            <Round
              size="m"
              className="pnote-more bg-transparent shadow-none -mt-sp-3 -mr-sp-4 -mb-sp-3 aria-expanded:bg-transparent aria-expanded:text-ink3"
              aria-label="Note actions"
              onClick={(event) => event.stopPropagation()}
            >
              <Icon name="moreThin" size={20} stroke={2} />
            </Round>
          </MenuTrigger>
          <MenuContent
            label="Note actions"
            size="s"
            className="w-mspop-w -mt-sp-1 translate-x-sp-2"
            onClick={(event) => event.stopPropagation()}
          >
            <MenuItem onSelect={onOpen}>
              <Icon name="edit" size={20} />
              <span>Edit</span>
            </MenuItem>
            <MenuItem danger onSelect={onDelete}>
              <Icon name="trash" size={20} />
              <span>Delete</span>
            </MenuItem>
          </MenuContent>
        </Menu>
      </div>
      <div
        data-slot="project-note-text"
        onClick={(event) => {
          if ((event.target as Element).closest("a")) event.stopPropagation();
        }}
      >
        {parts.map((part, index) =>
          part.type === "text" ? (
            <span key={`text-${index}`}>{part.text}</span>
          ) : (
            <a
              key={`link-${index}`}
              href={part.href}
              {...(part.obsidian
                ? { rel: "noopener" }
                : { target: "_blank", rel: "noopener noreferrer" })}
              onClick={(event) => event.stopPropagation()}
            >
              {part.title}
            </a>
          ),
        )}
      </div>
      {(() => {
        const ids = notePhotoIds(note);
        if (!ids.length) return null;
        if (ids.length === 1) {
          return <ProjectNotePhoto photoId={ids[0]!} preview={false} onView={onViewPhoto} />;
        }
        return (
          <div data-slot="project-note-photos" className="grid grid-cols-2 gap-sp-3">
            {ids.map((id) => (
              <ProjectNotePhoto key={id} photoId={id} preview={false} onView={onViewPhoto} />
            ))}
          </div>
        );
      })()}
    </article>
  );
}

type FormPhoto = { id: string; localData?: string };

function ProjectNoteForm({
  projectId,
  note,
  onClose,
  onSave,
}: {
  projectId: string;
  note: ProjectNote | null;
  onClose: () => void;
  onSave: (input: SaveNoteInput) => Promise<boolean>;
}) {
  const dateId = useId();
  const textId = useId();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [date, setDate] = useState(note?.date ?? today());
  const [text, setText] = useState(note?.text ?? "");
  const [formPhotos, setFormPhotos] = useState<FormPhoto[]>(() =>
    note ? notePhotoIds(note).map((id) => ({ id })) : [],
  );
  const [saving, setSaving] = useState(false);
  const links = useMemo(() => linksInText(text), [text]);
  const hasPhoto = formPhotos.length > 0;

  useEffect(() => {
    if (note) return;
    const timer = window.setTimeout(() => textRef.current?.focus(), 350);
    return () => window.clearTimeout(timer);
  }, [note]);

  const readFiles = async (files: FileList | null, append: boolean) => {
    if (!files?.length) return;
    const incoming: FormPhoto[] = [];
    for (const file of Array.from(files)) {
      try {
        const data = await shrinkCover(file);
        if (data.length > MAX_NOTE_PHOTO_DATA) throw new Error("large-photo");
        incoming.push({ id: newId(), localData: data });
      } catch (error) {
        console.error("Фото заметки:", error instanceof Error ? error.message : "read");
        toast("Could not compress photo");
      }
    }
    if (!incoming.length) return;
    setFormPhotos((prev) =>
      append
        ? [...prev, ...incoming].slice(0, MAX_NOTE_PHOTOS)
        : incoming.slice(0, MAX_NOTE_PHOTOS),
    );
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const trimmed = text.trim();
    if (!trimmed) {
      toast("Write a note");
      textRef.current?.focus();
      return;
    }
    setSaving(true);
    try {
      const ids = formPhotos.map((p) => p.id);
      const newPhotos = formPhotos
        .filter((p): p is { id: string; localData: string } => Boolean(p.localData))
        .map((p) => ({ id: p.id, data: p.localData }));
      const ok = await onSave({
        note: {
          id: note?.id ?? newId(),
          projectId,
          date: date || today(),
          text: trimmed,
          photoId: ids[0] ?? null,
          photoIds: ids.length ? ids : null,
        },
        knownUpdatedAt: note?.updatedAt ?? null,
        newPhotos,
      });
      if (ok) onClose();
    } catch (error) {
      console.error("Заметка:", error);
      toast("Could not save note");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form data-slot="project-note-form" onSubmit={(event) => void submit(event)}>
      <label className="text-small text-ink2" htmlFor={dateId}>
        Date
      </label>
      <Input
        id={dateId}
        type="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
      />
      <label className="text-small text-ink2" htmlFor={textId}>
        Note
      </label>
      <Textarea
        ref={textRef}
        id={textId}
        rows={4}
        placeholder="What happened?"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {links.length ? (
        <div data-slot="chips" className="mb-sp-4">
          {links.map((url) => (
            <a
              key={url.href}
              data-slot="chip"
              href={url.href}
              title={url.href}
              {...(url.protocol === "obsidian:"
                ? { rel: "noopener" }
                : { target: "_blank", rel: "noopener noreferrer" })}
            >
              {linkAutoTitle(url)}
            </a>
          ))}
        </div>
      ) : null}

      <p className="mt-sp-3 mb-sp-5 text-small text-ink2">
        {formPhotos.length > 1 ? `Photos (${formPhotos.length}/${MAX_NOTE_PHOTOS})` : "Photo"}
      </p>
      {formPhotos.length <= 1 ? (
        <ProjectNotePhoto
          photoId={formPhotos[0]?.localData ? null : (formPhotos[0]?.id ?? null)}
          localData={formPhotos[0]?.localData ?? null}
          preview
        />
      ) : (
        <div data-slot="project-note-photos" className="grid grid-cols-2 gap-sp-3">
          {formPhotos.map((p) => (
            <div key={p.id} className="relative">
              <ProjectNotePhoto
                photoId={p.localData ? null : p.id}
                localData={p.localData ?? null}
                preview
              />
              <button
                type="button"
                aria-label="Remove this photo"
                className="absolute top-sp-2 right-sp-2 grid size-btn-s place-items-center rounded-pill bg-card text-ink"
                onClick={() => setFormPhotos((prev) => prev.filter((x) => x.id !== p.id))}
              >
                <Icon name="close" size={14} stroke={2.4} />
              </button>
            </div>
          ))}
        </div>
      )}
      <div data-slot="coveract">
        <label data-slot="icbtn" title="Upload photo">
          <Icon name="upload" size={21} stroke={1.8} />
          <input
            type="file"
            accept="image/*"
            multiple
            aria-label="Upload photo"
            onChange={(event) => {
              const files = event.target.files;
              void readFiles(files, false).finally(() => {
                event.target.value = "";
              });
            }}
          />
        </label>
        {hasPhoto && formPhotos.length < MAX_NOTE_PHOTOS ? (
          <label data-slot="icbtn" title="Add another photo">
            <Icon name="plus" size={21} stroke={1.8} />
            <input
              type="file"
              accept="image/*"
              multiple
              aria-label="Add another photo"
              onChange={(event) => {
                const files = event.target.files;
                void readFiles(files, true).finally(() => {
                  event.target.value = "";
                });
              }}
            />
          </label>
        ) : null}
        {hasPhoto ? (
          <button
            type="button"
            data-slot="icbtn"
            aria-label="Remove photo"
            title="Remove photo"
            onClick={() => setFormPhotos([])}
          >
            <Icon name="trash" size={21} stroke={1.8} />
          </button>
        ) : null}
      </div>
      <div className="mt-sp-8">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

function ProjectNotePhoto({
  photoId,
  localData,
  preview,
  onView,
}: {
  photoId: string | null;
  localData?: string | null;
  preview: boolean;
  onView?: (data: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [observedPhotoId, setObservedPhotoId] = useState<string | null>(null);
  const visible = !!photoId && observedPhotoId === photoId && !localData;
  useEffect(() => {
    if (!photoId || localData) return;
    const element = ref.current;
    if (!element) return;
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setObservedPhotoId(photoId);
          observer.disconnect();
        }
      },
      { threshold: 0 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [photoId, localData]);

  const photoQuery = useQuery({
    ...photoQueryOptions(photoId ?? ""),
    enabled: !!photoId && !localData && visible,
  });
  const src = localData ?? photoQuery.data ?? null;

  return (
    <div
      ref={ref}
      data-slot={preview ? "project-note-photo-preview" : "project-note-photo"}
      data-photo-id={photoId ?? undefined}
      role={onView && src ? "button" : undefined}
      tabIndex={onView && src ? 0 : undefined}
      aria-label={onView && src ? "Open photo" : undefined}
      onClick={(event) => {
        if (!src || !onView) return;
        event.stopPropagation();
        onView(src);
      }}
      onKeyDown={(event) => {
        if (!src || !onView) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          event.stopPropagation();
          onView(src);
        }
      }}
    >
      {src ? (
        <img src={src} alt="Note photo" />
      ) : preview && !photoId && !localData ? (
        <span>No photo</span>
      ) : null}
    </div>
  );
}

function photoQueryOptions(photoId: string) {
  return {
    queryKey: ["project-photo", photoId] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      getProjectPhotoFn({
        data: { id: photoId },
        signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
      }),
    staleTime: Infinity,
    retry: false,
  };
}

function ProjectPhotoViewer({
  source,
  onOpenChange,
}: {
  source: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog.Root open={!!source} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-10 bg-photo-scrim" />
        <Dialog.Content
          data-slot="project-photo-viewer"
          aria-label="Photo"
          className="fixed inset-0 z-10 grid place-items-center p-sp-7 outline-none"
          onClick={() => onOpenChange(false)}
        >
          {source ? (
            <img src={source} alt="Note photo" onClick={(event) => event.stopPropagation()} />
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

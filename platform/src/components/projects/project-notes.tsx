// Лента заметок и шторка проекта (П5.11 / #199). Фото отдельно запрашивается при видимости.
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
  projectNoteDateText,
  projectNotePhotoChange,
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
  newPhoto: { id: string; data: string } | null;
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

  const save = async ({ note, knownUpdatedAt, newPhoto }: SaveNoteInput): Promise<boolean> => {
    const result = await saveProjectNoteFn({
      data: { note, knownUpdatedAt, newPhoto },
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
        toast("Не получилось сохранить заметку");
      }
      return false;
    }

    queryClient.setQueryData<ProjectNote[]>(queryKey, (rows) =>
      sortProjectNotes(
        [...(rows ?? []).filter((row) => row.id !== result.record.id), result.record],
        projectId,
      ),
    );
    toast(knownUpdatedAt ? "Сохранено" : "Заметка добавлена");
    return true;
  };

  const remove = async (note: ProjectNote) => {
    const yes = await confirm({
      title: "Удалить заметку?",
      text: "Заметка уйдёт из ленты проекта. Вернуть можно из бэкапа или файла.",
      yes: "Удалить",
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
        toast("Не получилось удалить заметку");
      }
      return;
    }
    queryClient.setQueryData<ProjectNote[]>(queryKey, (rows) =>
      (rows ?? []).filter((row) => row.id !== note.id),
    );
    toast("Заметка удалена");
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
          Записать заметку…
        </AddButton>
        {query.isError && query.data === undefined ? (
          <p data-slot="project-notes-error">Не удалось загрузить заметки</p>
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
          <p data-slot="soon">Пока заметок нет</p>
        )}
      </div>

      <Sheet
        open={target !== null}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        title={editing ? "Заметка" : "Новая заметка"}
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
              aria-label="Действия с заметкой"
              onClick={(event) => event.stopPropagation()}
            >
              <Icon name="moreThin" size={20} stroke={2} />
            </Round>
          </MenuTrigger>
          <MenuContent
            label="Действия с заметкой"
            size="s"
            className="w-mspop-w -mt-sp-1 translate-x-sp-2"
            onClick={(event) => event.stopPropagation()}
          >
            <MenuItem onSelect={onOpen}>
              <Icon name="edit" size={20} />
              <span>Изменить</span>
            </MenuItem>
            <MenuItem danger onSelect={onDelete}>
              <Icon name="trash" size={20} />
              <span>Удалить</span>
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
      {note.photoId ? (
        <ProjectNotePhoto photoId={note.photoId} preview={false} onView={onViewPhoto} />
      ) : null}
    </article>
  );
}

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
  const [photoId, setPhotoId] = useState<string | null>(note?.photoId ?? null);
  const [newPhotoData, setNewPhotoData] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const links = useMemo(() => linksInText(text), [text]);
  const hasPhoto = !!newPhotoData || !!photoId;

  useEffect(() => {
    if (note) return;
    const timer = window.setTimeout(() => textRef.current?.focus(), 350);
    return () => window.clearTimeout(timer);
  }, [note]);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = await shrinkCover(file);
      if (data.length > MAX_NOTE_PHOTO_DATA) throw new Error("large-photo");
      setNewPhotoData(data);
    } catch (error) {
      console.error("Фото заметки:", error instanceof Error ? error.message : "read");
      toast("Не получилось сжать фото");
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const trimmed = text.trim();
    if (!trimmed) {
      toast("Напиши заметку");
      textRef.current?.focus();
      return;
    }
    setSaving(true);
    try {
      const newPhoto = newPhotoData ? { id: newId(), data: newPhotoData } : null;
      const desiredPhotoId = newPhoto?.id ?? photoId;
      const photo = projectNotePhotoChange(note?.photoId ?? null, desiredPhotoId);
      const ok = await onSave({
        note: {
          id: note?.id ?? newId(),
          projectId,
          date: date || today(),
          text: trimmed,
          photoId: photo.photoId,
        },
        knownUpdatedAt: note?.updatedAt ?? null,
        newPhoto,
      });
      if (ok) onClose();
    } catch (error) {
      console.error("Заметка:", error);
      toast("Не получилось сохранить заметку");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form data-slot="project-note-form" onSubmit={(event) => void submit(event)}>
      <label className="text-small text-ink2" htmlFor={dateId}>
        Дата
      </label>
      <Input
        id={dateId}
        type="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
      />
      <label className="text-small text-ink2" htmlFor={textId}>
        Заметка
      </label>
      <Textarea
        ref={textRef}
        id={textId}
        rows={4}
        placeholder="Что произошло?"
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

      <p className="mt-sp-3 mb-sp-5 text-small text-ink2">Фото</p>
      <ProjectNotePhoto photoId={newPhotoData ? null : photoId} localData={newPhotoData} preview />
      <div data-slot="coveract">
        <label data-slot="icbtn" title="Загрузить фото">
          <Icon name="upload" size={21} stroke={1.8} />
          <input
            type="file"
            accept="image/*"
            aria-label="Загрузить фото"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              void readFile(file);
            }}
          />
        </label>
        {hasPhoto ? (
          <button
            type="button"
            data-slot="icbtn"
            aria-label="Убрать фото"
            title="Убрать фото"
            onClick={() => {
              setNewPhotoData(null);
              setPhotoId(null);
            }}
          >
            <Icon name="trash" size={21} stroke={1.8} />
          </button>
        ) : null}
      </div>
      <div className="mt-sp-8">
        <Button type="submit" disabled={saving}>
          {saving ? "Сохраняю…" : "Сохранить"}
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
      aria-label={onView && src ? "Открыть фото" : undefined}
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
        <img src={src} alt="Фото к заметке" />
      ) : preview && !photoId && !localData ? (
        <span>Нет фото</span>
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
          aria-label="Фото"
          className="fixed inset-0 z-10 grid place-items-center p-sp-7 outline-none"
          onClick={() => onOpenChange(false)}
        >
          {source ? (
            <img src={source} alt="Фото к заметке" onClick={(event) => event.stopPropagation()} />
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// Photos of project notes (fetched only when they come into view), the full-screen viewer, and
// the text of a note with its links.
import { useQuery } from "@tanstack/react-query";
import { Dialog } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { getProjectPhotoFn } from "~/data/project-note-fns";
import { linkSegments } from "~/lib/links";

/** The stored picture once `ref` has been on screen; `data` is a picture not saved yet. */
export function NotePhoto({
  photoId,
  data,
  onView,
}: {
  photoId: string;
  data?: string;
  onView: (src: string) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (data || seen || !element) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [data, seen]);
  const query = useQuery({
    queryKey: ["project-photo", photoId] as const,
    queryFn: ({ signal }) =>
      getProjectPhotoFn({
        data: { id: photoId },
        signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
      }),
    staleTime: Infinity,
    retry: false,
    enabled: !data && seen,
  });
  const src = data ?? query.data ?? null;

  return (
    <button
      ref={ref}
      type="button"
      data-slot="pj-photo"
      data-photo-id={photoId}
      aria-label="Open photo"
      onClick={() => src && onView(src)}
    >
      {src ? <img src={src} alt="" /> : null}
    </button>
  );
}

export function PhotoViewer({ source, onClose }: { source: string | null; onClose: () => void }) {
  return (
    <Dialog.Root open={!!source} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-10 bg-photo-scrim" />
        <Dialog.Content
          data-slot="project-photo-viewer"
          aria-label="Photo"
          aria-describedby={undefined}
          className="fixed inset-0 z-10 grid place-items-center p-sp-7 outline-none"
          onClick={onClose}
        >
          <Dialog.Title className="sr-only">Photo</Dialog.Title>
          {source ? (
            <img src={source} alt="Photo" onClick={(event) => event.stopPropagation()} />
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Text with short links; a tap on a link opens it and nothing else. */
export function LinkedText({ text }: { text: string }) {
  return linkSegments(text).map((part, index) =>
    part.type === "text" ? (
      <span key={index}>{part.text}</span>
    ) : (
      <a
        key={index}
        href={part.href}
        {...(part.obsidian
          ? { rel: "noopener" }
          : { target: "_blank", rel: "noopener noreferrer" })}
        onClick={(event) => event.stopPropagation()}
      >
        {part.title}
      </a>
    ),
  );
}

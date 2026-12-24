// Note of a task: links as in the sheet, the text can be selected and copied (#46).
import { linkSegments } from "~/lib/links";

export function NoteText({
  text,
  short,
  onToggle,
}: {
  text: string;
  /** Only the first two lines */
  short?: boolean;
  /** A tap folds or unfolds the note */
  onToggle?: () => void;
}) {
  const parts = linkSegments(text);
  if (!parts.length) return null;
  return (
    <div
      data-slot="tnote"
      data-short={short ? "" : undefined}
      onClick={(e) => {
        e.stopPropagation();
        // Selecting the text is not a tap
        if (onToggle && !window.getSelection()?.toString()) onToggle();
      }}
    >
      {parts.map((p, i) =>
        p.type === "text" ? (
          <span key={i}>{p.text}</span>
        ) : (
          <a
            key={i}
            href={p.href}
            target={p.obsidian ? undefined : "_blank"}
            rel={p.obsidian ? undefined : "noopener noreferrer"}
            onClick={(e) => e.stopPropagation()}
          >
            {p.title}
          </a>
        ),
      )}
    </div>
  );
}

// Note under a task: links formatted as in P2.1; text can be selected and copied (#46 / feedback.css).
import { linkSegments } from "~/lib/links";

/** inline renders text inside a task or popover (Variant 2) without the note tongue below the card. */
/** full: the whole note, unclamped (variant B unfolded in the card, #510). */
export function NoteText({
  text,
  inline,
  full,
}: {
  text: string;
  inline?: boolean;
  full?: boolean;
}) {
  const parts = linkSegments(text);
  if (!parts.length) return null;
  return (
    <div data-slot={inline ? "tnote-in" : "tnote"} data-full={full ? "" : undefined}>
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

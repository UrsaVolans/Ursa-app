// Заметка под делом: ссылки как в П2.1; текст можно выделить и скопировать (#46 / feedback.css).
import { linkSegments } from "~/lib/links";

/** inline — текст внутри дела или всплывашки (Variant 2), без язычка под карточкой. */
export function NoteText({ text, inline }: { text: string; inline?: boolean }) {
  const parts = linkSegments(text);
  if (!parts.length) return null;
  return (
    <div data-slot={inline ? "tnote-in" : "tnote"}>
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

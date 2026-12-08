// Заметка под делом: ссылки как в П2.1; текст можно выделить и скопировать (#46 / feedback.css).
import { linkSegments } from "~/lib/links";

export function NoteText({ text }: { text: string }) {
  const parts = linkSegments(text);
  if (!parts.length) return null;
  return (
    <div data-slot="tnote">
      {parts.map((p, i) =>
        p.type === "text" ? (
          <span key={i}>{p.text}</span>
        ) : (
          <a
            key={i}
            href={p.href}
            target={p.obsidian ? undefined : "_blank"}
            rel={p.obsidian ? undefined : "noopener noreferrer"}
          >
            {p.title}
          </a>
        ),
      )}
    </div>
  );
}

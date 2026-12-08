// Видение проекта: ссылки коротко (как NoteText), тап открывает настройки (кроме самой ссылки).
import { linkSegments } from "~/lib/links";

export function VisionText({ text, onOpenSettings }: { text: string; onOpenSettings: () => void }) {
  const parts = linkSegments(text);
  return (
    <div
      data-slot="pjvision"
      role="button"
      tabIndex={0}
      onClick={(e) => {
        if ((e.target as Element).closest?.("a")) return;
        onOpenSettings();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenSettings();
        }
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
          >
            {p.title}
          </a>
        ),
      )}
    </div>
  );
}

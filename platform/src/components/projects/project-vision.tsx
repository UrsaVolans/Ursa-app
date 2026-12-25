// Vision of a project, edited in place: a tap turns the text into a growing field, leaving the
// field saves, Escape drops the change. A tap on a link opens the link.
import { useRef, useState } from "react";
import { LinkedText } from "~/components/projects/note-photo";
import { GrowText } from "~/components/ui/field";

export function ProjectVision({ text, onSave }: { text: string; onSave: (text: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const drop = useRef(false);
  const edit = () => {
    drop.current = false;
    setDraft(text);
  };

  if (draft !== null)
    return (
      <GrowText
        className="pj-vision-field"
        aria-label="Vision"
        autoFocus
        maxLength={5000}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => e.target.setSelectionRange(draft.length, draft.length)}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          drop.current = true;
          e.currentTarget.blur();
        }}
        onBlur={() => {
          const next = draft.trim();
          if (!drop.current && next !== text.trim()) onSave(next);
          setDraft(null);
        }}
      />
    );

  return text.trim() ? (
    <div
      data-slot="pj-vision"
      role="button"
      tabIndex={0}
      onClick={(e) => {
        if (!(e.target as Element).closest("a")) edit();
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
        e.preventDefault();
        edit();
      }}
    >
      <LinkedText text={text} />
    </div>
  ) : (
    <button type="button" data-slot="pj-novision" onClick={edit}>
      + Add vision
    </button>
  );
}

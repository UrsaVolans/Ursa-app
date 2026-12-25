// Row of a task: checkbox, title, caption with the note, spent time and the timer
// (docs/design-reference.md, Today). A tap on the title opens the task sheet.
import { type ReactNode, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { useVariant } from "~/components/settings/use-variant";
import { RowTimerButton, useTimedMinutes } from "~/components/shell/timer";
import { NoteText } from "~/components/today/note-text";
import { today } from "~/lib/dates";
import { fmtMin } from "~/lib/format";
import { type BoardTask, cardDone, type RowCaption } from "~/lib/today-board";
import { cn } from "~/lib/utils";

export function TaskRow({
  task,
  minutes,
  caption,
  end,
  dateLabel,
  dragOpen,
  dragHasDate,
  onToggleDone,
  onOpen,
}: {
  task: BoardTask;
  minutes: number;
  caption: RowCaption;
  /** Stands in place of the timer button; a running timer takes the place back */
  end?: ReactNode;
  /** Short date in the Inbox and in a project */
  dateLabel?: string;
  /** On the project screen: whether the task can be dragged into "Next step" */
  dragOpen?: boolean;
  /** On the project screen: whether the task has a date (where it goes from the slot) */
  dragHasDate?: boolean;
  onToggleDone: () => void;
  onOpen: () => void;
}) {
  const done = cardDone(task);
  const title = task.title.trim() || "Untitled";
  const note = task.note.trim() ? task.note : "";
  const [noteMode] = useVariant("taskNotes");
  const [noteOpen, setNoteOpen] = useState(false);
  const timing = useTimedMinutes("task", task.id) !== null;
  const toggleNote = () => setNoteOpen((v) => !v);
  const words = [caption.name, caption.part].filter(Boolean).join(" · ");

  return (
    <div
      data-slot="twrap"
      data-id={task.id}
      data-open={dragOpen === undefined ? undefined : dragOpen ? "1" : "0"}
      data-has-date={dragHasDate === undefined ? undefined : dragHasDate ? "1" : "0"}
      data-note-mode={note ? noteMode : undefined}
      className={cn(done && "done")}
    >
      <Ring done={done} onToggle={onToggleDone} />
      <div data-slot="tbody" onClick={onOpen}>
        <button type="button" data-slot="tt">
          <span>{title}</span>
        </button>
        {words || (note && noteMode === "icon") ? (
          <span data-slot="meta">
            {words ? (
              <span data-slot="meta-name">
                {caption.color ? (
                  <i style={{ background: caption.color }} aria-hidden="true" />
                ) : null}
                {words}
              </span>
            ) : null}
            {note && noteMode === "icon" ? (
              <button
                type="button"
                data-slot="tnote-btn"
                aria-expanded={noteOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleNote();
                }}
              >
                <Icon name="note" size={14} stroke={1.55} />
                {noteOpen ? "Hide" : "Note"}
              </button>
            ) : null}
          </span>
        ) : null}
        {note && noteMode === "show" ? (
          <NoteText text={note} short={!noteOpen} onToggle={toggleNote} />
        ) : null}
      </div>
      {timing ? null : minutes > 0 ? <span data-slot="tm">{fmtMin(minutes)}</span> : null}
      {timing || (!done && end === undefined && !dateLabel) ? (
        <RowTimerButton
          item={{ kind: "task", id: task.id, title, color: caption.color ?? "", day: today() }}
        />
      ) : (
        end
      )}
      {dateLabel ? <small data-slot="ib-date">{dateLabel}</small> : null}
      {note && noteMode === "icon" ? (
        // A line of its own under the row: the checkbox and the timer stay beside the title
        <div data-slot="tnote-fold" data-open={noteOpen ? "" : undefined} inert={!noteOpen}>
          <div>
            <NoteText text={note} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Checkbox of a task; also used by the rows of Timeline. */
export function Ring({
  done,
  label,
  onToggle,
}: {
  done: boolean;
  label?: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      data-slot="ring"
      aria-label={label ?? (done ? "Clear mark" : "Mark done")}
      onClick={(e) => {
        e.stopPropagation();
        // The pop belongs to the mark just made, not to rows that were done before
        if (!done) popOnce(e.currentTarget);
        onToggle();
      }}
    >
      <i aria-hidden="true" />
    </button>
  );
}

/** One pop of the mark (motion.css). */
export function popOnce(el: HTMLElement) {
  el.setAttribute("data-pop", "");
  setTimeout(() => el.removeAttribute("data-pop"), 400);
}

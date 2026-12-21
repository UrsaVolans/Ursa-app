// Task card on Today — matches taskCard() in prototype
// "−15м" / "+15м" / "…" controls live in the sheet (P5.5); tapping the card opens the sheet.
// Repeat (#84): ⟳ beside the title; skipped occurrence is dimmed without strikethrough.
// Notes have three variants in Settings (Variant 2, lib/variants.ts → taskNotes):
// current — tongue below card; A — two lines inside task; B — "note" in the caption line that
// unfolds the note inside the card (#510).
import { type ReactNode, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { RowTimerButton } from "~/components/shell/timer";
import { useVariant } from "~/components/settings/use-variant";
import { Card } from "~/components/ui/card";
import { today } from "~/lib/dates";
import { NoteText } from "~/components/today/note-text";
import { fmtMin } from "~/lib/format";
import { carriedText } from "~/lib/row-info";
import type { GroupMode } from "~/lib/group-mode";
import { type BoardProject, type BoardSphere, type BoardTask, cardDone } from "~/lib/today-board";
import { cn } from "~/lib/utils";

export function TaskCard({
  task,
  minutes,
  spheres,
  project,
  groupMode = "parts",
  groupKey,
  dateLabel,
  /** For the project screen: whether the task can be dragged into "Next step". */
  dragOpen,
  /** For the project screen: whether the task has a date (drop zone from slot). */
  dragHasDate,
  onToggleDone,
  onOpen,
}: {
  task: BoardTask;
  minutes: number;
  spheres: BoardSphere[];
  project: BoardProject | undefined;
  groupMode?: GroupMode;
  groupKey?: string;
  /** Short date shown in Inbox. */
  dateLabel?: string;
  dragOpen?: boolean;
  dragHasDate?: boolean;
  onToggleDone: () => void;
  onOpen: () => void;
}) {
  const done = cardDone(task);
  const title = task.title.trim() || "Untitled";
  const live = spheres.filter((s) => !s.deletedAt && !s.archived);
  const [noteMode] = useVariant("taskNotes");
  const note = task.note.trim() ? task.note : "";
  const [noteOpen, setNoteOpen] = useState(false);
  const noteToggle =
    note && noteMode === "icon" ? (
      <NoteToggle open={noteOpen} onToggle={() => setNoteOpen((v) => !v)} />
    ) : null;

  return (
    <div
      data-slot="twrap"
      data-id={task.id}
      data-open={dragOpen === undefined ? undefined : dragOpen ? "1" : "0"}
      data-has-date={dragHasDate === undefined ? undefined : dragHasDate ? "1" : "0"}
      data-note-mode={note ? noteMode : undefined}
      className={cn(
        done && "done",
        task.missed && "missed",
        note && noteMode === "tab" && "hasnote",
      )}
    >
      <Card
        kind="task"
        role="button"
        tabIndex={0}
        aria-label={title}
        className={cn("flex cursor-pointer items-center gap-sp-6 px-sp-7 py-sp-4", done && "done")}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpen();
          }
        }}
      >
        <button
          type="button"
          data-slot="ring"
          aria-label={done ? "Clear mark" : "Mark done"}
          onClick={(e) => {
            e.stopPropagation();
            // Check pop (#534) only for the mark just made, not for done tasks on first render
            if (!done) popOnce(e.currentTarget);
            onToggleDone();
          }}
        >
          {done ? <Icon name="check" size={11} stroke={3.2} /> : null}
        </button>
        <div data-slot="tbody" className="min-w-0 flex-1">
          <span data-slot="tt">
            {title}
            {task.repeat ? (
              <span data-slot="trep" role="img" aria-label="repeats">
                <Icon name="repeat" size={14} stroke={2} />
              </span>
            ) : null}
          </span>
          <TaskMeta
            live={live}
            project={project}
            groupMode={groupMode}
            groupKey={groupKey}
            after={noteToggle}
          />
          {!done && carriedText(task.carriedCount) ? (
            <span data-slot="tinfo" title="How many times the task auto-moved to the next day">
              {carriedText(task.carriedCount)}
            </span>
          ) : null}
          {note && noteMode === "show" ? <NoteText text={note} inline /> : null}
        </div>
        {/* Minutes before ▶, so the button keeps its place at the right edge (#519) */}
        {minutes > 0 ? <span data-slot="tm">{fmtMin(minutes)}</span> : null}
        {!done && !dateLabel ? (
          <RowTimerButton
            item={{
              kind: "task",
              id: task.id,
              title,
              color: live[0]?.color ?? "",
              day: today(),
            }}
          />
        ) : null}
        {dateLabel ? (
          <small
            data-slot="ib-date"
            className="flex-none rounded-xs bg-chip px-sp-4 py-sp-1 text-tiny text-ink3"
          >
            {dateLabel}
          </small>
        ) : null}
        {noteToggle ? (
          // Full-width line under the task row: ring and ▷ stay put, the note slides open (#513)
          <div
            data-slot="tnote-fold"
            data-open={noteOpen ? "" : undefined}
            inert={!noteOpen}
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <NoteText text={note} inline full />
            </div>
          </div>
        ) : null}
      </Card>
      {note && noteMode === "tab" ? <NoteText text={note} /> : null}
    </div>
  );
}

/** Variant B (#510): quiet "note" marker in the caption line; tap unfolds the note in the card. */
function NoteToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      data-slot="tnote-btn"
      aria-expanded={open}
      aria-label={open ? "Hide note" : "Show note"}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Icon name="note" size={14} stroke={2} />
      note
    </button>
  );
}

function TaskMeta({
  live,
  project,
  groupMode,
  groupKey,
  after,
}: {
  live: BoardSphere[];
  project: BoardProject | undefined;
  groupMode: GroupMode;
  groupKey?: string;
  /** Appended after the caption, e.g. the note marker (#510). */
  after?: ReactNode;
}) {
  const tail = after ? (
    <>
      {live.length || project ? <span aria-hidden="true">·</span> : null}
      {after}
    </>
  ) : null;
  if (live.length && groupMode === "spheres") {
    const own = live.find((sp) => sp.id === groupKey) || live[0]!;
    const rest = live.filter((sp) => sp !== own);
    const aria =
      rest.length > 0
        ? `${own.title}, also: ${rest.map((sp) => sp.title).join(", ")}${
            project ? `, project: ${project.title.trim() || "Untitled"}` : ""
          }`
        : undefined;
    return (
      <span data-slot="meta" data-dots="" aria-label={aria}>
        <i style={{ background: own.color }} aria-hidden="true" />
        {own.title}
        {rest.map((sp) => (
          <i key={sp.id} style={{ background: sp.color }} title={sp.title} aria-hidden="true" />
        ))}
        {project ? ` · ${project.title.trim() || "Untitled"}` : null}
        {tail}
      </span>
    );
  }

  const first = live[0];
  const extra = live.length > 1 ? ` +${live.length - 1}` : "";
  if (!first && !project) return after ? <span data-slot="meta">{after}</span> : null;
  return (
    <span data-slot="meta">
      {first ? (
        <>
          <i style={{ background: first.color }} aria-hidden="true" />
          {first.title}
          {extra}
        </>
      ) : null}
      {project ? `${first ? " · " : ""}${project.title.trim() || "Untitled"}` : null}
      {tail}
    </span>
  );
}

/** Mark the ring for one check-pop animation (styles in motion.css). */
function popOnce(el: HTMLElement) {
  el.setAttribute("data-pop", "");
  setTimeout(() => el.removeAttribute("data-pop"), 400);
}

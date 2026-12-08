// Карточка дела на «Сегодня» — taskCard() в app/js/today.js.
// −15м / +15м / «…» — в шторке (П5.5); тап по карточке открывает шторку.
import { Icon } from "~/components/icons/icon";
import { Card } from "~/components/ui/card";
import { NoteText } from "~/components/today/note-text";
import { fmtMin } from "~/lib/format";
import type { BoardProject, BoardSphere, BoardTask } from "~/lib/today-board";
import { cn } from "~/lib/utils";

export function TaskCard({
  task,
  minutes,
  spheres,
  project,
  onToggleDone,
  onOpen,
}: {
  task: BoardTask;
  minutes: number;
  spheres: BoardSphere[];
  project: BoardProject | undefined;
  onToggleDone: () => void;
  onOpen: () => void;
}) {
  const done = task.status === "done";
  const title = task.title.trim() || "Без названия";
  const live = spheres.filter((s) => !s.deletedAt && !s.archived);
  const first = live[0];
  const extra = live.length > 1 ? ` +${live.length - 1}` : "";

  return (
    <div
      data-slot="twrap"
      data-id={task.id}
      className={cn(done && "done", task.note.trim() && "hasnote")}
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
          aria-label={done ? "Снять отметку" : "Отметить сделанным"}
          onClick={(e) => {
            e.stopPropagation();
            onToggleDone();
          }}
        >
          {done ? <Icon name="check" size={11} stroke={3.2} /> : null}
        </button>
        <div data-slot="tbody" className="min-w-0 flex-1">
          <span data-slot="tt">{title}</span>
          {first || project ? (
            <span data-slot="meta">
              {first ? (
                <>
                  <i style={{ background: first.color }} aria-hidden="true" />
                  {first.title}
                  {extra}
                </>
              ) : null}
              {project ? `${first ? " · " : ""}${project.title.trim() || "Без названия"}` : null}
            </span>
          ) : null}
        </div>
        {minutes > 0 ? <span data-slot="tm">{fmtMin(minutes)}</span> : null}
      </Card>
      {task.note.trim() ? <NoteText text={task.note} /> : null}
    </div>
  );
}

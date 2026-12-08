// Карточка дела на «Сегодня» — taskCard() в app/js/today.js.
// −15м / +15м / «…» в замороженном прототипе живут в шторке (П5.5); здесь на карточке,
// пока шторки нет — иначе нечем править время (проверка задачи).
import { Icon } from "~/components/icons/icon";
import { Card } from "~/components/ui/card";
import { NoteText } from "~/components/today/note-text";
import { toast } from "~/components/ui/toast";
import { fmtMin } from "~/lib/format";
import type { BoardProject, BoardSphere, BoardTask } from "~/lib/today-board";
import { cn } from "~/lib/utils";

export function TaskCard({
  task,
  minutes,
  spheres,
  project,
  onToggleDone,
  onAdjustSpent,
}: {
  task: BoardTask;
  minutes: number;
  spheres: BoardSphere[];
  project: BoardProject | undefined;
  onToggleDone: () => void;
  onAdjustSpent: (delta: number) => void;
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
        className={cn("flex items-center gap-sp-6 px-sp-7 py-sp-4", done && "done")}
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
          {/* Временные кнопки времени до шторки П5.5 */}
          <div data-slot="tacts" className="flex flex-wrap items-center gap-sp-3">
            <button
              type="button"
              className="text-ui text-ink3"
              aria-label="Минус 15 минут"
              onClick={(e) => {
                e.stopPropagation();
                onAdjustSpent(-15);
              }}
            >
              −15м
            </button>
            <button
              type="button"
              className="text-ui text-ink3"
              aria-label="Плюс 15 минут"
              onClick={(e) => {
                e.stopPropagation();
                onAdjustSpent(15);
              }}
            >
              +15м
            </button>
            <button
              type="button"
              className="text-ui text-ink3"
              aria-label="Ещё"
              onClick={(e) => {
                e.stopPropagation();
                toast("Меню дела — в шторке (П5.5)");
              }}
            >
              <Icon name="more" size={16} />
            </button>
          </div>
        </div>
        {minutes > 0 ? <span data-slot="tm">{fmtMin(minutes)}</span> : null}
      </Card>
      {task.note.trim() ? <NoteText text={task.note} /> : null}
    </div>
  );
}

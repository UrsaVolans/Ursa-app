// Карточка дела на «Сегодня» — taskCard() в app/js/today.js.
// −15м / +15м / «…» — в шторке (П5.5); тап по карточке открывает шторку.
// Повтор (#84): ⟳ рядом с названием; пропущенный раз — бледный, без зачёркивания.
import { Icon } from "~/components/icons/icon";
import { RowTimerButton } from "~/components/shell/timer";
import { Card } from "~/components/ui/card";
import { today } from "~/lib/dates";
import { NoteText } from "~/components/today/note-text";
import { fmtMin } from "~/lib/format";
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
  /** Для экрана проекта: можно ли тащить в «следующий шаг». */
  dragOpen,
  /** Для экрана проекта: есть ли дата (зона сброса из слота). */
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
  /** Короткая дата во входящих (app/js/nav.js → .ibdate). */
  dateLabel?: string;
  dragOpen?: boolean;
  dragHasDate?: boolean;
  onToggleDone: () => void;
  onOpen: () => void;
}) {
  const done = cardDone(task);
  const title = task.title.trim() || "Без названия";
  const live = spheres.filter((s) => !s.deletedAt && !s.archived);

  return (
    <div
      data-slot="twrap"
      data-id={task.id}
      data-open={dragOpen === undefined ? undefined : dragOpen ? "1" : "0"}
      data-has-date={dragHasDate === undefined ? undefined : dragHasDate ? "1" : "0"}
      className={cn(done && "done", task.missed && "missed", task.note.trim() && "hasnote")}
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
          <span data-slot="tt">
            {title}
            {task.repeat ? (
              <span data-slot="trep" role="img" aria-label="повторяется">
                <Icon name="repeat" size={14} stroke={2} />
              </span>
            ) : null}
          </span>
          <TaskMeta live={live} project={project} groupMode={groupMode} groupKey={groupKey} />
        </div>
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
        {minutes > 0 ? <span data-slot="tm">{fmtMin(minutes)}</span> : null}
        {dateLabel ? (
          <small
            data-slot="ib-date"
            className="flex-none rounded-xs bg-chip px-sp-4 py-sp-1 text-tiny text-ink3"
          >
            {dateLabel}
          </small>
        ) : null}
      </Card>
      {task.note.trim() ? <NoteText text={task.note} /> : null}
    </div>
  );
}

function TaskMeta({
  live,
  project,
  groupMode,
  groupKey,
}: {
  live: BoardSphere[];
  project: BoardProject | undefined;
  groupMode: GroupMode;
  groupKey?: string;
}) {
  if (live.length && groupMode === "spheres") {
    const own = live.find((sp) => sp.id === groupKey) || live[0]!;
    const rest = live.filter((sp) => sp !== own);
    const aria =
      rest.length > 0
        ? `${own.title}, ещё: ${rest.map((sp) => sp.title).join(", ")}${
            project ? `, проект: ${project.title.trim() || "Без названия"}` : ""
          }`
        : undefined;
    return (
      <span data-slot="meta" data-dots="" aria-label={aria}>
        <i style={{ background: own.color }} aria-hidden="true" />
        {own.title}
        {rest.map((sp) => (
          <i key={sp.id} style={{ background: sp.color }} title={sp.title} aria-hidden="true" />
        ))}
        {project ? ` · ${project.title.trim() || "Без названия"}` : null}
      </span>
    );
  }

  const first = live[0];
  const extra = live.length > 1 ? ` +${live.length - 1}` : "";
  if (!first && !project) return null;
  return (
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
  );
}

// «Все привычки» (11.3): активные привычки и архив с «Вернуть». В прототипе такого экрана нет —
// собрано из карточки привычки (habit-card.tsx), «Добавить…» и заголовков блоков «Сегодня».
import { useState } from "react";
import { Icon } from "~/components/icons/icon";
import { AddButton } from "~/components/ui/add-button";
import { Round, roundVariants } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { habitArchivedText, habitListGroups, habitPlanText, type HabitRecord } from "~/lib/habits";

type ProjectLite = { id: string; title: string; deletedAt?: Date | string | null };

export function HabitList({
  habits,
  projects,
  onOpen,
  onNew,
  onRestore,
}: {
  habits: readonly HabitRecord[];
  projects: readonly ProjectLite[];
  onOpen: (habit: HabitRecord) => void;
  onNew: () => void;
  onRestore: (habit: HabitRecord) => void;
}) {
  const { active, archived } = habitListGroups(habits);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const projectTitle = (id: string | null | undefined) => {
    const p = id ? projects.find((x) => x.id === id && !x.deletedAt) : undefined;
    return p ? p.title.trim() || "Без названия" : "";
  };

  return (
    <div data-slot="habit-list" className="mt-sp-8">
      <div data-slot="part" data-g="active">
        <div data-slot="parthead">
          {/* Значок в кружке, как у групп «Сейчас» / «Потом»: заголовки обоих блоков на одной линии */}
          <span data-slot="part-ic" className={roundVariants({ size: "m" })} aria-hidden="true">
            <Icon name="repeat" size={18} />
          </span>
          <h2>
            АКТИВНЫЕ
            <span data-slot="count">{active.length || ""}</span>
          </h2>
          <Round size="m" aria-label="Новая привычка" onClick={onNew}>
            <Icon name="plus" size={18} stroke={2} />
          </Round>
        </div>
        <AddButton onClick={onNew}>Добавить привычку</AddButton>
        {active.length ? (
          <div data-slot="tasks" data-list="active">
            {active.map((h) => (
              <HabitRow
                key={h.id}
                habit={h}
                meta={[habitPlanText(h), projectTitle(h.projectId)]}
                onOpen={() => onOpen(h)}
              />
            ))}
          </div>
        ) : (
          <p data-slot="nowhint">Активных привычек нет</p>
        )}
      </div>

      {archived.length ? (
        <div data-slot="part" data-g="archive">
          <div data-slot="parthead">
            <button
              type="button"
              data-slot="part-toggle"
              className="flex min-w-0 flex-1 items-center gap-sp-5 text-left"
              aria-expanded={archiveOpen}
              onClick={() => setArchiveOpen((o) => !o)}
            >
              <span data-slot="part-ic" className={roundVariants({ size: "m" })} aria-hidden="true">
                <Icon name={archiveOpen ? "chevronUp" : "chevronDown"} size={16} stroke={2.2} />
              </span>
              <h2>
                АРХИВ
                <span data-slot="count">{archived.length}</span>
              </h2>
            </button>
          </div>
          {archiveOpen ? (
            <div data-slot="tasks" data-list="archive">
              {archived.map((h) => (
                <HabitRow
                  key={h.id}
                  habit={h}
                  meta={[habitArchivedText(h), projectTitle(h.projectId)]}
                  onOpen={() => onOpen(h)}
                  onRestore={() => onRestore(h)}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Строка списка: как карточка привычки на «Сегодня» (обводка цветом привычки), без отметок. */
function HabitRow({
  habit,
  meta,
  onOpen,
  onRestore,
}: {
  habit: HabitRecord;
  meta: string[];
  onOpen: () => void;
  onRestore?: () => void;
}) {
  const title = habit.title.trim() || "Без названия";
  return (
    <Card
      kind="task"
      data-habit-row=""
      data-id={habit.id}
      className="habit-card flex cursor-pointer items-center gap-sp-6 px-sp-7 py-sp-4"
      style={{ borderColor: habit.color, ["--hc" as string]: habit.color }}
      onClick={onOpen}
    >
      <span data-slot="hic" aria-hidden="true">
        <Icon name="repeat" size={13} stroke={2.4} />
      </span>
      <button
        type="button"
        data-slot="tbody"
        className="min-w-0 flex-1"
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
      >
        <span data-slot="tt">{title}</span>
        <span data-slot="meta">{meta.filter(Boolean).join(" · ")}</span>
      </button>
      {onRestore ? (
        <button
          type="button"
          data-slot="chip"
          aria-label={`Вернуть «${title}» из архива`}
          className="flex min-h-btn-m flex-none items-center gap-sp-3 rounded-pill bg-gray-soft px-sp-6 text-ui font-semibold"
          onClick={(e) => {
            e.stopPropagation();
            onRestore();
          }}
        >
          <Icon name="undo" size={16} stroke={2} />
          Вернуть
        </button>
      ) : null}
    </Card>
  );
}

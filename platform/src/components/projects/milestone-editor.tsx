// Список вех в шторке настроек проекта (П5.10 / #198).
import { useCallback, useMemo, useRef, useState, type Ref } from "react";
import { Icon } from "~/components/icons/icon";
import { AddButton } from "~/components/ui/add-button";
import { Round } from "~/components/ui/button";
import { confirm } from "~/components/ui/confirm";
import { Input } from "~/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { toast } from "~/components/ui/toast";
import { useCollection, useRecords } from "~/data/use-data";
import { dayToDate, today } from "~/lib/dates";
import { nextMilestoneOrder, sortMilestones } from "~/lib/milestones";
import { newId } from "~/lib/id";
import { useMilestoneDrag } from "./use-milestone-drag";

export function MilestoneEditor({
  projectId,
  sectionRef,
}: {
  projectId: string;
  sectionRef?: Ref<HTMLDivElement>;
}) {
  const query = useCollection("milestones");
  const { save, remove, cloud } = useRecords("milestones");
  const listRef = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState(false);
  const [renameId, setRenameId] = useState<string | null>(null);
  const milestones = useMemo(
    () => sortMilestones(query.data ?? [], projectId),
    [query.data, projectId],
  );
  const reorder = useCallback(
    (ids: string[]) => {
      ids.forEach((id, index) => save({ id, order: index + 1 }));
    },
    [save],
  );
  useMilestoneDrag({
    listRef,
    enabled: cloud.ok && milestones.length > 1 && !adding && renameId === null,
    onReorder: reorder,
  });

  const create = (title: string) => {
    const trimmed = title.trim();
    setAdding(false);
    if (!trimmed) return;
    save({
      id: newId(),
      projectId,
      title: trimmed,
      order: nextMilestoneOrder(query.data ?? [], projectId),
      achieved: null,
    });
  };

  const rename = (id: string, title: string) => {
    const trimmed = title.trim();
    const current = milestones.find((milestone) => milestone.id === id);
    setRenameId(null);
    if (trimmed && current && trimmed !== current.title) save({ id, title: trimmed });
  };

  const toggle = (id: string, achieved: string | null) => {
    save({ id, achieved: achieved ? null : today() });
  };

  const deleteMilestone = async (id: string, title: string) => {
    if (!cloud.ok) {
      toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
      return;
    }
    const yes = await confirm({
      title: `Удалить веху «${title}»?`,
      text: "Веха уйдёт из списка. Вернуть можно из бэкапа или файла.",
      yes: "Удалить",
      danger: true,
    });
    if (yes) {
      remove(id);
      toast("Веха удалена");
    }
  };

  return (
    <div ref={sectionRef} data-slot="milestone-editor">
      <p className="mt-sp-7 mb-sp-5 text-small text-ink2">Вехи</p>
      <div ref={listRef} data-slot="milestone-list">
        {milestones.map((milestone) =>
          renameId === milestone.id ? (
            <MilestoneNameInput
              key={milestone.id}
              initialTitle={milestone.title}
              label="Название вехи"
              onSave={(title) => rename(milestone.id, title)}
              onCancel={() => setRenameId(null)}
            />
          ) : (
            <div
              key={milestone.id}
              data-milestone-id={milestone.id}
              data-slot="milestone-row"
              className={milestone.achieved ? "is-done" : undefined}
            >
              <button
                type="button"
                role="checkbox"
                data-slot="milestone-check"
                aria-checked={!!milestone.achieved}
                aria-label={
                  milestone.achieved ? "Снять отметку «достигнута»" : "Отметить веху достигнутой"
                }
                onClick={() => toggle(milestone.id, milestone.achieved)}
              >
                {milestone.achieved ? <Icon name="check" size={13} stroke={3} /> : null}
              </button>
              <span data-slot="milestone-title">{milestone.title || "Без названия"}</span>
              {milestone.achieved ? (
                <small data-slot="milestone-date">
                  {dayToDate(milestone.achieved).toLocaleDateString("ru-RU", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </small>
              ) : null}
              <Menu>
                <MenuTrigger asChild>
                  <Round
                    className="size-[calc(var(--btn-m)-var(--sp-5))] bg-transparent text-ink3 shadow-none"
                    aria-label="Действия с вехой"
                  >
                    <Icon name="more" size={20} stroke={2} />
                  </Round>
                </MenuTrigger>
                <MenuContent
                  label="Действия с вехой"
                  size="s"
                  className="mt-[calc(var(--sp-1)/2)] translate-x-sp-1 w-[calc(var(--menu-w-s)-var(--sp-9)-var(--sp-3))]"
                >
                  <MenuItem onSelect={() => setRenameId(milestone.id)}>Переименовать</MenuItem>
                  <MenuItem
                    danger
                    onSelect={() => void deleteMilestone(milestone.id, milestone.title)}
                  >
                    Удалить
                  </MenuItem>
                </MenuContent>
              </Menu>
            </div>
          ),
        )}
        {adding ? (
          <MilestoneNameInput
            initialTitle=""
            label="Название вехи"
            onSave={create}
            onCancel={() => setAdding(false)}
          />
        ) : null}
      </div>
      <AddButton
        data-slot="pjaddv"
        className="min-h-btn-l"
        onClick={() => {
          if (!cloud.ok) {
            toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
            return;
          }
          setAdding(true);
        }}
      >
        Добавить веху
      </AddButton>
    </div>
  );
}

function MilestoneNameInput({
  initialTitle,
  label,
  onSave,
  onCancel,
}: {
  initialTitle: string;
  label: string;
  onSave: (title: string) => void;
  onCancel: () => void;
}) {
  const finished = useRef(false);
  const valueRef = useRef(initialTitle);
  const save = () => {
    if (finished.current) return;
    finished.current = true;
    onSave(valueRef.current);
  };

  return (
    <div data-slot="milestone-row" className="is-editing">
      <Input
        data-slot="milestone-input"
        className="mb-0 flex-1 rounded-xs px-sp-5 py-sp-4 text-input"
        autoFocus
        autoComplete="off"
        maxLength={200}
        aria-label={label}
        placeholder="Название вехи"
        defaultValue={initialTitle}
        onChange={(event) => {
          valueRef.current = event.target.value;
        }}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            finished.current = true;
            onCancel();
          }
        }}
      />
    </div>
  );
}

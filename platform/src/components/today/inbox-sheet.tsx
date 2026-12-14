// "Входящие" (Inbox) sheet (#195). Based on #inbox in app/index.html + fillInbox in app/js/nav.js.
import { useMemo, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { TaskCard } from "~/components/today/task-card";
import { AddButton } from "~/components/ui/add-button";
import { Round } from "~/components/ui/button";
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "~/components/ui/menu";
import { Sheet } from "~/components/ui/sheet";
import { useCollection } from "~/data/use-data";
import { useTodayActions, useTodayBoard } from "~/data/use-today-board";
import { type Day, today } from "~/lib/dates";
import { dayLabelShort } from "~/lib/format";
import {
  IB_SORT_KEY,
  IB_SORTS,
  inInboxSheet,
  inboxGroups,
  readIbSort,
  type IbSort,
} from "~/lib/inbox";
import { type BoardTask, listCard } from "~/lib/today-board";

function readSort(): IbSort {
  try {
    return readIbSort(
      typeof localStorage === "undefined" ? null : localStorage.getItem(IB_SORT_KEY),
    );
  } catch {
    return "new";
  }
}

function writeSort(v: IbSort) {
  try {
    localStorage.setItem(IB_SORT_KEY, v);
  } catch {
    /* private browsing — keep in memory only */
  }
}

/** Sum of CSS tokens in px (for Radix alignOffset) — matches today-header (#228). */
function tokenSumPx(a: string, b: string): number {
  if (typeof document === "undefined") return 0;
  const s = getComputedStyle(document.documentElement);
  return (parseFloat(s.getPropertyValue(a)) || 0) + (parseFloat(s.getPropertyValue(b)) || 0);
}

export function InboxSheet({
  open,
  onOpenChange,
  onAdd,
  onOpenTask,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: () => void;
  onOpenTask: (task: BoardTask) => void;
}) {
  const [sort, setSort] = useState<IbSort>(readSort);
  // Offset toward Close: btn-l + sp-5 aligns menu right edge with screen edge (prototype #ibSortPop).
  const [alignToClose, setAlignToClose] = useState(0);
  const day = today();
  const board = useTodayBoard(day);
  const actions = useTodayActions(day);
  const projectsQ = useCollection("projects");
  const spheresQ = useCollection("spheres");

  const sphereMap = useMemo(
    () => new Map((spheresQ.data ?? []).map((s) => [s.id, { id: s.id, deletedAt: s.deletedAt }])),
    [spheresQ.data],
  );

  // Recurring task uses its today or nearest upcoming occurrence (#334).
  const items = useMemo(
    () =>
      board.tasks
        .filter((t) => inInboxSheet(t, sphereMap, board.projects))
        .map((t) => listCard(t, day)),
    [board.tasks, board.projects, sphereMap, day],
  );

  const groups = useMemo(() => {
    const spheres = (spheresQ.data ?? []).map((s) => ({
      id: s.id,
      title: s.title,
      color: s.color,
      order: s.order,
      deletedAt: s.deletedAt,
      archived: s.archived,
    }));
    const projects = (projectsQ.data ?? []).map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      deletedAt: p.deletedAt,
      order: p.order,
    }));
    return inboxGroups(items, sort, spheres, projects);
  }, [items, sort, spheresQ.data, projectsQ.data]);

  const changeSort = (v: string) => {
    const next = readIbSort(v);
    setSort(next);
    writeSort(next);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Входящие"
      className="max-h-sheet-inbox min-h-sheet-inbox-min"
      actions={
        <Menu
          onOpenChange={(menuOpen) => {
            if (menuOpen) setAlignToClose(tokenSumPx("--btn-l", "--sp-5"));
          }}
        >
          <MenuTrigger asChild>
            <Round aria-label="Сортировать" aria-haspopup="menu">
              <Icon name="sort" size={20} />
            </Round>
          </MenuTrigger>
          {/*
            size m = 270 px. align=end aligns right edge to sort button;
            negative offset shifts toward "Закрыть" (Close, prototype right: sp-8) → x 100–370.
          */}
          <MenuContent label="Сортировка" alignOffset={-alignToClose}>
            <MenuRadioGroup value={sort} onValueChange={changeSort}>
              {IB_SORTS.map(([k, name]) => (
                <MenuRadioItem key={k} value={k}>
                  <span>{name}</span>
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
      }
    >
      <AddButton className="mb-sp-4" onClick={onAdd}>
        Добавить задачу
      </AddButton>
      <div data-slot="ib-list" className="flex flex-col gap-sp-4">
        {groups.map((g, i) => (
          <div key={g.title ?? `g-${i}`}>
            {g.title ? (
              <p data-slot="ib-group" className="mb-sp-3 mt-sp-6 px-sp-2 text-small text-ink3">
                {g.title}
              </p>
            ) : null}
            <div className="flex flex-col gap-sp-4">
              {g.items.map((task) => {
                const spheres = board.spheres.filter((s) => task.sphereIds.includes(s.id));
                const project = task.projectId ? board.projects.get(task.projectId) : undefined;
                return (
                  <TaskCard
                    key={task.id}
                    task={task}
                    minutes={board.minutesByTask.get(task.id) ?? 0}
                    spheres={spheres}
                    project={project}
                    dateLabel={task.date ? dayLabelShort(task.date as Day) : undefined}
                    onToggleDone={() => actions.toggleDone(task)}
                    onOpen={() => onOpenTask(task)}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {items.length === 0 ? (
        <div data-slot="empty" className="px-sp-4 py-sp-9 text-center text-body text-ink3">
          <p className="m-0">Пусто — всё разложено по местам 🌿</p>
        </div>
      ) : null}
    </Sheet>
  );
}

/** Count of tasks in Inbox — used to dim the inbox icon when empty. */
export function useInboxCount(): number {
  const board = useTodayBoard(today());
  const spheresQ = useCollection("spheres");
  return useMemo(() => {
    const map = new Map(
      (spheresQ.data ?? []).map((s) => [s.id, { id: s.id, deletedAt: s.deletedAt }]),
    );
    return board.tasks.filter((t) => inInboxSheet(t, map, board.projects)).length;
  }, [board.tasks, board.projects, spheresQ.data]);
}

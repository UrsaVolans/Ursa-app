// All habits list (#461, #593): clean active habits with chevrons (no streaks per study 136),
// followed by a compact collapsible Archive (N) section with Restore.
import { useMemo, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Card } from "~/components/ui/card";
import {
  habitArchivedText,
  habitListGroups,
  habitPlanText,
  type HabitMarkRecord,
  type HabitRecord,
} from "~/lib/habits";

type ProjectLite = { id: string; title: string; deletedAt?: Date | string | null };

export function HabitList({
  habits,
  projects,
  onOpen,
  onRestore,
}: {
  habits: readonly HabitRecord[];
  marks?: readonly HabitMarkRecord[];
  projects: readonly ProjectLite[];
  onOpen: (habit: HabitRecord) => void;
  onRestore: (habit: HabitRecord) => void;
}) {
  const { active, archived } = useMemo(() => habitListGroups(habits), [habits]);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const projectTitle = (id: string | null | undefined) => {
    const p = id ? projects.find((x) => x.id === id && !x.deletedAt) : undefined;
    return p ? p.title.trim() || "Untitled" : "";
  };

  return (
    <div data-slot="habit-list">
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
        <p data-slot="nowhint">No active habits</p>
      )}

      {archived.length ? (
        <div data-slot="habit-archive" data-g="archive">
          <button
            type="button"
            data-slot="part-toggle"
            aria-expanded={archiveOpen}
            onClick={() => setArchiveOpen((o) => !o)}
          >
            <span>
              Archive (<span data-slot="count">{archived.length}</span>)
            </span>
            <Icon
              name={archiveOpen ? "chevronUp" : "chevronDown"}
              size={16}
              stroke={2}
              className="text-ink3"
            />
          </button>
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

/** Borderless list row in All habits: colored orb, title & plan, chevron, or Restore. */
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
  const title = habit.title.trim() || "Untitled";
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
          aria-label={`Restore “${title}” from archive`}
          className="flex min-h-btn-m flex-none items-center gap-sp-3 rounded-pill bg-gray-soft px-sp-6 text-ui font-semibold"
          onClick={(e) => {
            e.stopPropagation();
            onRestore();
          }}
        >
          <Icon name="undo" size={16} stroke={2} />
          Restore
        </button>
      ) : (
        <span data-slot="habit-trail">
          <Icon name="chevronDown" size={16} stroke={2} className="-rotate-90 text-ink3" />
        </span>
      )}
    </Card>
  );
}

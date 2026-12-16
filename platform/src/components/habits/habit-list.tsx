// All habits list (#461): clean active habits with streak pills and chevrons,
// followed by a compact collapsible Archive (N) section with Restore.
import { useMemo, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Card } from "~/components/ui/card";
import { today } from "~/lib/dates";
import { plural } from "~/lib/format";
import {
  habitArchivedText,
  habitListGroups,
  habitPlanText,
  habitStreak,
  type HabitMarkRecord,
  type HabitRecord,
} from "~/lib/habits";

type ProjectLite = { id: string; title: string; deletedAt?: Date | string | null };

const DAY_FORMS = ["day", "days", "days"] as const;

export function HabitList({
  habits,
  marks,
  projects,
  onOpen,
  onRestore,
}: {
  habits: readonly HabitRecord[];
  marks: readonly HabitMarkRecord[];
  projects: readonly ProjectLite[];
  onOpen: (habit: HabitRecord) => void;
  onRestore: (habit: HabitRecord) => void;
}) {
  const { active, archived } = useMemo(() => habitListGroups(habits), [habits]);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const todayDay = today();

  const streaks = useMemo(() => {
    const marksByHabit = new Map<string, HabitMarkRecord[]>();
    for (const m of marks) {
      if (m.deletedAt) continue;
      let list = marksByHabit.get(m.habitId);
      if (!list) {
        list = [];
        marksByHabit.set(m.habitId, list);
      }
      list.push(m);
    }
    const map = new Map<string, number>();
    for (const h of active) {
      map.set(h.id, habitStreak(h, marksByHabit.get(h.id) ?? [], todayDay).current);
    }
    return map;
  }, [active, marks, todayDay]);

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
              streak={streaks.get(h.id) ?? 0}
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

/** Borderless list row in All habits: colored orb, title & plan, optional streak pill + chevron, or Restore. */
function HabitRow({
  habit,
  meta,
  streak = 0,
  onOpen,
  onRestore,
}: {
  habit: HabitRecord;
  meta: string[];
  streak?: number;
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
          {streak > 0 ? (
            <span
              data-slot="habit-streak"
              aria-label={
                habit.dir === "quit"
                  ? `${streak} ${plural(streak, DAY_FORMS)} without a slip`
                  : `${streak}-day streak`
              }
            >
              {streak} {plural(streak, DAY_FORMS)}
            </span>
          ) : null}
          <Icon name="chevronDown" size={16} stroke={2} className="-rotate-90 text-ink3" />
        </span>
      )}
    </Card>
  );
}

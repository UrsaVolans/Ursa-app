// All habits list (#461, #593, #595): Part of day / Spheres grouping (studies 133, 135 A),
// habit icons (119, 132), and a collapsible Archive (N) section with Restore.
import { startTransition, useEffect, useMemo, useState } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import { Card } from "~/components/ui/card";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { Segmented } from "~/components/ui/segmented";
import {
  groupHabitsByPart,
  groupHabitsBySphere,
  habitArchivedText,
  habitListGroups,
  habitPlanText,
  type HabitListGroupMode,
  type HabitMarkRecord,
  type HabitRecord,
  type HabitSphereLite,
} from "~/lib/habits";

type ProjectLite = { id: string; title: string; deletedAt?: Date | string | null };

const GROUP_KEY = "ursa.habits-group";

const GROUP_OPTIONS: { value: HabitListGroupMode; label: string }[] = [
  { value: "part", label: "Part of day" },
  { value: "spheres", label: "Spheres" },
];

function readHabitGroup(): HabitListGroupMode {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(GROUP_KEY) === "spheres"
      ? "spheres"
      : "part";
  } catch {
    return "part";
  }
}

export function HabitList({
  habits,
  projects,
  spheres = [],
  onOpen,
  onEdit,
  onRestore,
}: {
  habits: readonly HabitRecord[];
  marks?: readonly HabitMarkRecord[];
  projects: readonly ProjectLite[];
  spheres?: readonly HabitSphereLite[];
  onOpen: (habit: HabitRecord) => void;
  onEdit?: (habit: HabitRecord) => void;
  onRestore: (habit: HabitRecord) => void;
}) {
  const { active, archived } = useMemo(() => habitListGroups(habits), [habits]);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [groupMode, setGroupMode] = useState<HabitListGroupMode>("part");

  useEffect(() => {
    startTransition(() => setGroupMode(readHabitGroup()));
  }, []);

  const changeGroup = (next: HabitListGroupMode) => {
    setGroupMode(next);
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(GROUP_KEY, next);
    } catch {
      // private browsing
    }
  };

  const sections = useMemo(
    () =>
      groupMode === "spheres" ? groupHabitsBySphere(active, spheres) : groupHabitsByPart(active),
    [active, spheres, groupMode],
  );

  const projectTitle = (id: string | null | undefined) => {
    const p = id ? projects.find((x) => x.id === id && !x.deletedAt) : undefined;
    return p ? p.title.trim() || "Untitled" : "";
  };

  return (
    <div data-slot="habit-list">
      {active.length ? (
        <>
          <div className="mb-sp-6">
            <Segmented
              label="Habit grouping"
              options={GROUP_OPTIONS}
              value={groupMode}
              onChange={changeGroup}
            />
          </div>
          <div data-slot="tasks" data-list="active" className="flex flex-col gap-sp-6">
            {sections.map((sec) => (
              <div key={sec.key} data-slot="habit-group" data-group={sec.key}>
                <p
                  data-slot="habit-group-head"
                  className="mb-sp-3 flex items-center gap-sp-3 text-tiny font-semibold tracking-[0.08em] uppercase text-ink3"
                >
                  {sec.color ? (
                    <i
                      className="inline-block size-sp-3 rounded-pill"
                      style={{ background: sec.color }}
                      aria-hidden="true"
                    />
                  ) : null}
                  {sec.title}
                </p>
                <div className="flex flex-col">
                  {sec.items.map(({ habit: h, alsoIn }) => (
                    <HabitRow
                      key={`${sec.key}:${h.id}`}
                      habit={h}
                      meta={[
                        habitPlanText(h),
                        alsoIn.length ? `Also in ${alsoIn.join(", ")}` : "",
                        projectTitle(h.projectId),
                      ]}
                      onOpen={() => onOpen(h)}
                      onEdit={onEdit ? () => onEdit(h) : undefined}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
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
            <Icon name={archiveOpen ? "chevronUp" : "chevronDown"} size={14} stroke={2.2} />
            <span>
              Archive (<span data-slot="count">{archived.length}</span>)
            </span>
          </button>
          {archiveOpen ? (
            <div data-slot="tasks" data-list="archive">
              {archived.map((h) => (
                <HabitRow
                  key={h.id}
                  habit={h}
                  meta={[habitArchivedText(h), habitPlanText(h)]}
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

/** Borderless list row in All habits and Sphere → Habits: colored icon orb, title & plan, chevron, or Restore. */
export function HabitRow({
  habit,
  meta,
  onOpen,
  onEdit,
  onRestore,
}: {
  habit: HabitRecord;
  meta: string[];
  onOpen: () => void;
  onEdit?: () => void;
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
        {habit.icon ? (
          <PickIcon name={habit.icon} size={14} />
        ) : (
          <Icon name="repeat" size={13} stroke={2.4} />
        )}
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
          {onEdit ? (
            <Menu>
              <MenuTrigger asChild>
                <button
                  type="button"
                  data-slot="habit-more"
                  aria-label={`Actions for ${title}`}
                  className="grid size-btn-m place-items-center rounded-pill text-ink3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Icon name="moreThin" size={18} stroke={2} />
                </button>
              </MenuTrigger>
              <MenuContent label="Habit actions" size="s" align="end">
                <MenuItem onSelect={onEdit}>
                  <Icon name="edit" size={18} stroke={1.9} />
                  <span>Edit habit</span>
                </MenuItem>
                <MenuItem onSelect={onOpen}>
                  <Icon name="chevronDown" size={16} stroke={2} className="-rotate-90" />
                  <span>Open habit</span>
                </MenuItem>
              </MenuContent>
            </Menu>
          ) : null}
          <Icon name="chevronDown" size={16} stroke={2} className="-rotate-90 text-ink3" />
        </span>
      )}
    </Card>
  );
}

// Sphere chips of the habit sheet with "more…" and "collapse". State lives in habit-sheet.tsx.
import type { Row } from "~/data/collections";

type Sphere = Row<"spheres">;

export function SpheresBlock({
  visible,
  sphereById,
  selected,
  liveIds,
  shown,
  allOpen,
  onToggle,
  onShowAll,
  onCollapse,
  labelClassName = "mb-sp-5 mt-sp-3 text-small text-ink2",
  emptyText = "No spheres yet — task goes to Inbox",
}: {
  /** Spheres displayed in order. */
  visible: readonly string[];
  sphereById: ReadonlyMap<string, Sphere>;
  selected: ReadonlySet<string>;
  liveIds: readonly string[];
  /** Compact sphere row. */
  shown: ReadonlySet<string>;
  /** Expanded to show all spheres ("more…"). */
  allOpen: boolean;
  onToggle: (id: string) => void;
  onShowAll: () => void;
  onCollapse: () => void;
  /** Optional class override for the section heading (e.g. Habit sheet proximity spacing). */
  labelClassName?: string;
  /** Empty-state message when no spheres exist. */
  emptyText?: string;
}) {
  return (
    <>
      <p className={labelClassName}>Spheres</p>
      <div data-slot="chips" className="flex flex-wrap gap-sp-4">
        {visible.map((id) => {
          const sp = sphereById.get(id)!;
          const on = selected.has(id);
          return (
            <button
              key={id}
              type="button"
              data-slot="chip"
              aria-pressed={on}
              onClick={() => onToggle(id)}
            >
              <i aria-hidden="true" data-slot="sphere-dot" style={{ background: sp.color }} />
              <span>{sp.title}</span>
            </button>
          );
        })}
        {!allOpen && visible.length < liveIds.length ? (
          <button type="button" data-slot="chip" onClick={onShowAll}>
            more…
          </button>
        ) : null}
        {allOpen && liveIds.some((id) => !shown.has(id)) ? (
          <button type="button" data-slot="chip" onClick={onCollapse}>
            collapse
          </button>
        ) : null}
        {!liveIds.length ? <p className="m-0 text-small text-ink2">{emptyText}</p> : null}
      </div>
    </>
  );
}

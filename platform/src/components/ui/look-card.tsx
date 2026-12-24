// The card under a name field that chooses the look of a record (habit form, project forms): twelve
// icons, "All icons" for the full set by groups in place, then what the form adds below them
// (colors of a habit, photo of a project). Look: styles/habits.css.
import type { CSSProperties, ReactNode } from "react";
import { PickIcon } from "~/components/icons/icon";
import { ICON_GROUPS, type PickIconName } from "~/components/icons/paths";

export function LookCard({
  label,
  quick,
  groups = ICON_GROUPS,
  icon,
  style,
  all,
  onIcon,
  onAll,
  children,
}: {
  label: string;
  /** The twelve icons shown before "All icons" */
  quick: readonly PickIconName[];
  /** The full set by groups */
  groups?: typeof ICON_GROUPS;
  icon: string | null;
  /** Carries the color of the chosen icon */
  style: CSSProperties;
  /** The full set is open */
  all: boolean;
  onIcon: (icon: PickIconName) => void;
  onAll: () => void;
  children?: ReactNode;
}) {
  const icons = (keys: readonly PickIconName[]) => (
    <div data-slot="hf-icons">
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          aria-label={k.replace(/([A-Z])/g, " $1").toLowerCase()}
          aria-pressed={k === icon}
          onClick={() => onIcon(k)}
        >
          <PickIcon name={k} size={24} stroke={1.7} />
        </button>
      ))}
    </div>
  );
  return (
    <div data-slot="hf-look" data-tint="" style={style} role="group" aria-label={label}>
      {all
        ? groups.map(([group, keys]) => (
            <section key={group} aria-label={group}>
              <h5>{group}</h5>
              {icons(keys)}
            </section>
          ))
        : icons(quick)}
      <button type="button" data-slot="hf-all-icons" aria-expanded={all} onClick={onAll}>
        {all ? "Fewer icons" : "All icons ›"}
      </button>
      {children}
    </div>
  );
}

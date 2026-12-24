// Icon and color in the habit form (#657): a card under the name with twelve icons and the ten colors
// of the palette; "All icons" opens the full set by groups in place.
import { PickIcon } from "~/components/icons/icon";
import { ICON_GROUPS, type PickIconName } from "~/components/icons/paths";
import { habitTint } from "~/components/habits/habit-tile";
import { SPHERE_COLORS } from "~/lib/spheres";

const ICONS: readonly PickIconName[] = [
  "walk",
  "droplet",
  "read",
  "leaf",
  "phoneOff",
  "moon",
  "cup",
  "heart",
  "pen",
  "bed",
  "dumbbell",
  "sun",
];

export function HabitLook({
  icon,
  color,
  all,
  onIcon,
  onColor,
  onAll,
}: {
  icon: string | null;
  color: string;
  /** The full set is open */
  all: boolean;
  onIcon: (icon: PickIconName) => void;
  onColor: (color: string) => void;
  onAll: () => void;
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
    <div data-slot="hf-look" role="group" aria-label="Icon and color">
      {all
        ? ICON_GROUPS.map(([group, keys]) => (
            <section key={group} aria-label={group}>
              <h5>{group}</h5>
              {icons(keys)}
            </section>
          ))
        : icons(ICONS)}
      <button type="button" data-slot="hf-all-icons" aria-expanded={all} onClick={onAll}>
        {all ? "Fewer icons" : "All icons ›"}
      </button>
      <div data-slot="hf-colors">
        {SPHERE_COLORS.map((c, i) => (
          <button
            key={c}
            type="button"
            data-tint=""
            style={habitTint(c)}
            aria-label={`Color ${i + 1}`}
            aria-pressed={c === color}
            onClick={() => onColor(c)}
          >
            <i />
          </button>
        ))}
      </div>
    </div>
  );
}

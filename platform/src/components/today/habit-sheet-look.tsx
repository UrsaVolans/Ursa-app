// Icon and color in the habit form (#657): the shared look card with the ten colors of the palette.
import { habitTint } from "~/components/habits/habit-tile";
import type { PickIconName } from "~/components/icons/paths";
import { LookCard } from "~/components/ui/look-card";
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
  return (
    <LookCard
      label="Icon and color"
      quick={ICONS}
      icon={icon}
      style={habitTint(color)}
      all={all}
      onIcon={onIcon}
      onAll={onAll}
    >
      <LookColors color={color} onColor={onColor} />
    </LookCard>
  );
}

/** The ten colors under the icons of a look card. */
export function LookColors({
  color,
  onColor,
}: {
  color: string;
  onColor: (color: string) => void;
}) {
  return (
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
  );
}

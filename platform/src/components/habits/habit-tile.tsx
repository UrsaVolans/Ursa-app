// Icon of a habit on a tile of its color: the list, the page, the form (look: styles/habits.css).
import type { ComponentProps, CSSProperties } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import type { HabitRecord } from "~/lib/habits";

/** For the element around a habit with `data-tint`: its color, softened by the theme, is --hc. */
export const habitTint = (color: string) => ({ "--habit-raw": color }) as CSSProperties;

export function HabitTile({
  icon,
  size = 20,
  stroke = 1.9,
  ...props
}: ComponentProps<"span"> & Pick<HabitRecord, "icon"> & { size?: number; stroke?: number }) {
  return (
    <span data-slot="habit-tile" aria-hidden="true" {...props}>
      {icon ? (
        <PickIcon name={icon} size={size} stroke={stroke} />
      ) : (
        <Icon name="repeat" size={size} stroke={stroke} />
      )}
    </span>
  );
}

// The icon of a sphere in its circle of light (Frosted Light) or seal (Celestial Atlas).
// Sizes are set by the places that use it; look: styles/spheres-skin.css.
import type { CSSProperties } from "react";
import { PickIcon } from "~/components/icons/icon";
import { sphereIcon } from "~/components/icons/sphere-icon";

export function SphereMark({
  icon,
  color,
  size = 20,
}: {
  icon: string | null | undefined;
  color: string;
  /** Size of the glyph */
  size?: number;
}) {
  return (
    <span data-slot="sphere-icon" aria-hidden="true" style={{ "--c": color } as CSSProperties}>
      <PickIcon name={sphereIcon(icon)} size={size} stroke={1.75} />
    </span>
  );
}

// Chip: a pill that is chosen or not (sphere, project, filter). The dot carries the sphere color.
// Size, look and movement are in parts.css ([data-slot="chip"]), shared with links and labels that
// look like a chip; between chips the gap is sp-4.
import type { ComponentProps } from "react";

export function Chip({
  className,
  on,
  color,
  children,
  type = "button",
  ...props
}: Omit<ComponentProps<"button">, "color"> & {
  /** Chosen; leave out for a chip that only opens something */
  on?: boolean;
  /** Color of the dot */
  color?: string;
}) {
  return (
    <button data-slot="chip" type={type} aria-pressed={on} className={className} {...props}>
      {color ? <i aria-hidden="true" style={{ background: color }} /> : null}
      <span className="truncate">{children}</span>
    </button>
  );
}

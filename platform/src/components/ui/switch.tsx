// Switch: 46 × 26 track with a 20 px knob (look and movement in parts.css). For a switch on its own;
// a whole row that toggles keeps role="switch" itself and holds <span data-slot="sw" /> inside.
import type { ComponentProps } from "react";
import { cn } from "~/lib/utils";

export function Switch({
  checked,
  onChange,
  className,
  ...props
}: Omit<ComponentProps<"button">, "onChange" | "type"> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "grid size-btn-l flex-none place-items-center disabled:opacity-[0.34]",
        className,
      )}
      {...props}
    >
      <span data-slot="sw" />
    </button>
  );
}

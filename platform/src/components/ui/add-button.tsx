// "Добавить …" (Add …) — row with a dashed circle (.add in prototype).
// icon replaces the circle with a custom icon (e.g., plus in "Добавить проект" / "Добавить ссылку").
import type { ComponentProps, ReactNode } from "react";
import { cn } from "~/lib/utils";

export function AddButton({
  className,
  icon,
  children,
  type = "button",
  ...props
}: ComponentProps<"button"> & { icon?: ReactNode }) {
  return (
    <button
      data-slot="add"
      type={type}
      className={cn(
        "flex min-h-btn-l w-full items-center gap-sp-6 rounded-card px-sp-7 py-sp-3 text-body text-ink3 [&>svg]:flex-none [&>svg]:text-line",
        className,
      )}
      {...props}
    >
      {icon ?? (
        <i
          aria-hidden="true"
          className="size-add-dot flex-none rounded-pill border-2 border-dashed border-line"
        />
      )}
      {children}
    </button>
  );
}

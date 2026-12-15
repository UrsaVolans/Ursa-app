// Warning notice banner at the top of the screen (.notice in prototype), e.g. "Облако не ответило…".
// Sticks to the top on scroll.
import type { ComponentProps } from "react";
import { cn } from "~/lib/utils";

export function Notice({ className, role = "status", ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="notice"
      role={role}
      className={cn(
        "sticky top-sp-4 z-4 mx-0 mt-0 mb-sp-7 rounded-md bg-notice-bg px-sp-7 py-sp-6 text-small text-notice-ink shadow-card",
        className,
      )}
      {...props}
    />
  );
}

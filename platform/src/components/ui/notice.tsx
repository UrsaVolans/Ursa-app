// Плашка с предупреждением сверху экрана (.notice в прототипе): «Облако не ответило…».
// Прилипает к верху при прокрутке.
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

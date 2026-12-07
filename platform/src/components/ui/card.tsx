// Карточка — основа дел, привычек, сфер и блоков настроек (.card в прототипе).
// kind="task" — карточка дела, сферы или проекта: тень чуть сильнее (.card.task),
// а внутри шторки в темах B и C — светлее и с тенью посильнее (правило в app.css).
import type { ComponentProps } from "react";
import { cn } from "~/lib/utils";

export function Card({ className, kind, ...props }: ComponentProps<"div"> & { kind?: "task" }) {
  return (
    <div
      data-slot="card"
      data-kind={kind}
      className={cn(
        "rounded-card border border-edge bg-card px-sp-8 py-sp-7",
        kind === "task" ? "shadow-lift" : "shadow-card",
        className,
      )}
      {...props}
    />
  );
}

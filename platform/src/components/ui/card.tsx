// Card container — base for tasks, habits, spheres, and settings blocks (.card in prototype).
// kind="task" — card for a task, sphere, or project with stronger shadow (.card.task),
// rendered brighter with deeper shadow inside sheets in themes B and C (app.css rule).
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

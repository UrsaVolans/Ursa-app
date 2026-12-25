// Card container — base for tasks, habits, spheres, and settings blocks. Fill, frame and shadow
// are in parts.css. kind="task" — card of a task, sphere, or project; inside sheets it takes the
// colors of the sheet (app.css rule).
import type { ComponentProps } from "react";
import { cn } from "~/lib/utils";

export function Card({ className, kind, ...props }: ComponentProps<"div"> & { kind?: "task" }) {
  return (
    <div
      data-slot="card"
      data-kind={kind}
      className={cn("rounded-card px-sp-8 py-sp-7", className)}
      {...props}
    />
  );
}

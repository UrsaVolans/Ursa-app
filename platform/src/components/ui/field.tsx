// Text input and note textarea (.field in prototype). Font size is 16 px (text-input)
// to prevent Safari/iPhone from auto-zooming on focus.
import { type ComponentProps, forwardRef } from "react";
import { cn } from "~/lib/utils";

const field =
  "mb-sp-3 w-full rounded-md border border-field-edge bg-gray-soft p-sp-7 text-input text-ink placeholder:text-ink3 focus:border-accent focus:bg-field-focus focus:outline-none";

export const Input = forwardRef<HTMLInputElement, ComponentProps<"input">>(function Input(
  { className, ...props },
  ref,
) {
  return <input ref={ref} data-slot="input" className={cn(field, className)} {...props} />;
});

/** Resizable note textarea matching the prototype. */
export function Textarea({ className, rows = 2, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      rows={rows}
      className={cn(field, "min-h-btn-l resize-none leading-[1.4]", className)}
      {...props}
    />
  );
}

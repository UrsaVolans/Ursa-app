// Text input and note textarea. Font size is 16 px (text-input)
// to prevent Safari/iPhone from auto-zooming on focus.
import { type ComponentProps, type ReactNode, forwardRef } from "react";
import { cn } from "~/lib/utils";

const field =
  "mb-sp-3 w-full rounded-ctl border border-field-edge bg-field px-field-px py-sp-5 text-input leading-[1.375] text-ink placeholder:text-ink3 focus:border-accent focus:outline-none aria-invalid:border-danger";

export const Input = forwardRef<HTMLInputElement, ComponentProps<"input">>(function Input(
  { className, ...props },
  ref,
) {
  return (
    <input ref={ref} data-slot="input" className={cn(field, "h-btn-l", className)} {...props} />
  );
});

/** Resizable note textarea. */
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

/** Label 12 px above a field, 6 px between them; an error goes 6 px below the field. */
export function Field({
  label,
  error,
  className,
  children,
}: {
  label: ReactNode;
  error?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label data-slot="field" className={cn("mb-sp-5 block text-small text-ink2", className)}>
      <span className="mb-sp-3 block">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="block text-danger">
          {error}
        </span>
      ) : null}
    </label>
  );
}

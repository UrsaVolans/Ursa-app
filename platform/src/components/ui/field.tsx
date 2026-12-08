// Поле ввода и поле заметки (.field в прототипе). Текст в поле — 16 px (text-input):
// меньше нельзя, иначе iPhone приближает экран при тапе.
import { type ComponentProps, forwardRef } from "react";
import { cn } from "~/lib/utils";

const field =
  "mb-sp-3 w-full rounded-md border-0 bg-gray-soft p-sp-7 text-input focus:bg-white focus:outline-2 focus:outline-accent";

export const Input = forwardRef<HTMLInputElement, ComponentProps<"input">>(function Input(
  { className, ...props },
  ref,
) {
  return <input ref={ref} data-slot="input" className={cn(field, className)} {...props} />;
});

/** Заметка — растягивается по высоте вручную, как в прототипе. */
export function Textarea({ className, rows = 2, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      rows={rows}
      className={cn(field, "min-h-btn-l resize-y leading-[1.4]", className)}
      {...props}
    />
  );
}

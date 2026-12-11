// Кнопки Урсы — один в один с прототипом (app/css/base.css: .btn, .round, .pill).
// asChild — отдать вид другому элементу (например, ссылке), как в shadcn/ui.
import { type VariantProps, cva } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "~/lib/utils";

type AsChild = { asChild?: boolean };

/** Кнопка с текстом во всю ширину: главная, «призрачная», «Удалить». */
export const buttonVariants = cva(
  "flex min-h-btn-l w-full items-center justify-center rounded-md px-sp-7 text-ui font-bold disabled:bg-soft disabled:text-ink4",
  {
    variants: {
      variant: {
        primary: "bg-sel-strong text-white",
        ghost: "bg-gray-soft text-ink",
        danger: "bg-danger-soft text-danger",
        // «Удалить» в подтверждении — красная заливка (.btn.redfill)
        destructive: "bg-danger-fill text-white",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

export function Button({
  className,
  variant,
  asChild,
  type = "button",
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants> & AsChild) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      type={asChild ? undefined : type}
      className={cn(buttonVariants({ variant }), className)}
      {...props}
    />
  );
}

/** Круглая кнопка со значком.
 * size="m" — поменьше у частей дня (.parthead .round): фон --soft, без тени.
 * size="sm" — .round.sm в шторках: фон --gray-soft. */
export const roundVariants = cva("grid flex-none place-items-center rounded-pill", {
  variants: {
    size: {
      l: "size-btn-l bg-soft shadow-card aria-pressed:bg-sel aria-pressed:text-white",
      m: "size-btn-m bg-soft aria-expanded:bg-sel aria-expanded:text-white aria-pressed:bg-sel aria-pressed:text-white",
      sm: "size-btn-m bg-gray-soft aria-expanded:bg-sel aria-expanded:text-white aria-pressed:bg-sel aria-pressed:text-white",
    },
  },
  defaultVariants: { size: "l" },
});

export function Round({
  className,
  size,
  asChild,
  type = "button",
  ...props
}: ComponentProps<"button"> & VariantProps<typeof roundVariants> & AsChild) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="round"
      type={asChild ? undefined : type}
      className={cn(roundVariants({ size }), className)}
      {...props}
    />
  );
}

/** Таблетка — действие с текстом и значком (.pill). */
export function Pill({
  className,
  asChild,
  type = "button",
  ...props
}: ComponentProps<"button"> & AsChild) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="pill"
      type={asChild ? undefined : type}
      className={cn(
        "flex h-btn-l items-center gap-sp-4 rounded-pill bg-soft px-sp-7 font-bold shadow-card",
        className,
      )}
      {...props}
    />
  );
}

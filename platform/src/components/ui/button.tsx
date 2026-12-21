// Ursa buttons matching the prototype 1:1.
// asChild delegates visual styling to another element (e.g. a link), matching shadcn/ui.
import { type VariantProps, cva } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "~/lib/utils";

type AsChild = { asChild?: boolean };

/** Full-width text button: primary, ghost, or delete. */
export const buttonVariants = cva(
  "flex min-h-btn-l w-full items-center justify-center rounded-md px-sp-7 text-ui font-bold disabled:bg-soft disabled:text-ink4",
  {
    variants: {
      variant: {
        primary: "bg-sel-strong text-sel-ink",
        ghost: "bg-gray-soft text-ink",
        danger: "bg-danger-soft text-danger",
        // Red fill for destructive confirmation button (.btn.redfill)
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
  onPointerDown,
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants> & AsChild) {
  const Comp = asChild ? Slot.Root : "button";
  const primary = (variant ?? "primary") === "primary";
  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? "primary"}
      type={asChild ? undefined : type}
      className={cn(buttonVariants({ variant }), className)}
      onPointerDown={(e) => {
        // Living Glass (#534): one short glint along the lit edge, restarted by each press
        if (primary) glint(e.currentTarget);
        onPointerDown?.(e as Parameters<NonNullable<typeof onPointerDown>>[0]);
      }}
      {...props}
    />
  );
}

/** Restart the one-shot glint animation on a primary button (styles in motion.css). */
function glint(el: HTMLElement) {
  el.removeAttribute("data-glint");
  void el.offsetWidth; // Reflow so a rapid second press replays the animation
  el.setAttribute("data-glint", "");
  el.addEventListener("animationend", () => el.removeAttribute("data-glint"), { once: true });
}

/** Round icon button.
 * size="m" — compact size for part-of-day headers (.parthead .round): --soft background, no shadow.
 * size="sm" — .round.sm inside sheets: --gray-soft background. */
export const roundVariants = cva("grid flex-none place-items-center rounded-pill", {
  variants: {
    size: {
      l: "size-btn-l bg-soft shadow-card aria-pressed:bg-sel aria-pressed:text-sel-ink",
      m: "size-btn-m bg-soft",
      sm: "size-btn-m bg-gray-soft aria-expanded:bg-sel aria-expanded:text-sel-ink aria-pressed:bg-sel aria-pressed:text-sel-ink",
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

/** Pill action button with icon and text (.pill). */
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

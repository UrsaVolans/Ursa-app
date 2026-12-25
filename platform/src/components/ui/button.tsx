// Ursa buttons: text button, round icon button, pill.
// asChild delegates visual styling to another element (e.g. a link), matching shadcn/ui.
import { type VariantProps, cva } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "~/lib/utils";

type AsChild = { asChild?: boolean };

/**
 * Full-width text button: primary, ghost (secondary) or danger. Fills, frames and shadows are in
 * parts.css; a class passed from outside still wins.
 */
export const buttonVariants = cva(
  "flex min-h-btn-l w-full items-center justify-center gap-sp-3 rounded-ctl px-sp-7 text-btn font-medium disabled:opacity-[0.34]",
  {
    variants: { variant: { primary: "", ghost: "", danger: "" } },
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
        // One short glint across the button, restarted by each press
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
 * size="m" — compact size for part-of-day headers: --soft background, no shadow.
 * size="sm" — the same size inside sheets: --gray-soft background.
 * size="s" — 32 px close button of a sheet; its touch area is 44 px. */
export const roundVariants = cva("grid flex-none place-items-center rounded-pill", {
  variants: {
    size: {
      l: "size-btn-l bg-soft shadow-card aria-pressed:bg-sel aria-pressed:text-sel-ink",
      m: "size-btn-m bg-soft",
      s: "relative size-btn-s bg-seg-track text-ink2 after:absolute after:-inset-sp-3 after:content-['']",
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
        "flex h-btn-l items-center gap-sp-4 rounded-pill bg-soft px-sp-7 font-medium shadow-card",
        className,
      )}
      {...props}
    />
  );
}

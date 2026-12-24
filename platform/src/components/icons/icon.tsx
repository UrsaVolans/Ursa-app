// Prototype icons as React components (P3.2, #188).
// <Icon> mirrors svgOf() from prototype; <PickIcon> mirrors icSvg() from prototype;
// <Glow> renders the sphere-colored glowing circle (glow() in spheres.js).
import type { ComponentProps, CSSProperties } from "react";
import { cn } from "~/lib/utils";
import {
  FILLED,
  LUCIDE_ICONS,
  type PickIconName,
  PROJECT_ICONS,
  SPHERE_ICONS,
  SPHERE_PICTOGRAMS,
  UI_ICONS,
  type UiIconName,
} from "./paths";

type SvgProps = Omit<ComponentProps<"svg">, "children" | "stroke" | "name"> & {
  /** Width and height in px, matching svgOf(inner, s) in prototype */
  size?: number;
  /** Stroke width matching svgOf(inner, s, w) */
  stroke?: number;
};

/** Bare 24×24 SVG with currentColor stroke. `inner` comes from paths.ts static constants only. */
export function Svg({
  inner,
  size = 20,
  stroke = 1.8,
  filled,
  className,
  ...props
}: SvgProps & { inner: string; filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      {...(filled
        ? {}
        : {
            stroke: "currentColor",
            strokeWidth: stroke,
            strokeLinecap: "round" as const,
            strokeLinejoin: "round" as const,
          })}
      aria-hidden="true"
      className={cn("flex-none", className)}
      // oxlint-disable-next-line react/no-danger -- static constants from paths.ts only
      dangerouslySetInnerHTML={{ __html: inner }}
      {...props}
    />
  );
}

/** UI icon: <Icon name="plus" size={18} stroke={2} />. Defaults to 20 px, stroke 1.8. */
export function Icon({ name, ...props }: SvgProps & { name: UiIconName }) {
  return <Svg inner={UI_ICONS[name]} filled={FILLED.has(name)} {...props} />;
}

/** Inner SVG markup for a sphere or project icon key; falls back to star if unknown. */
export function pickIconInner(name: string | null | undefined): string {
  if (name && Object.hasOwn(SPHERE_ICONS, name))
    return SPHERE_ICONS[name as keyof typeof SPHERE_ICONS];
  if (name && Object.hasOwn(SPHERE_PICTOGRAMS, name))
    return SPHERE_PICTOGRAMS[name as keyof typeof SPHERE_PICTOGRAMS];
  if (name && Object.hasOwn(PROJECT_ICONS, name))
    return PROJECT_ICONS[name as keyof typeof PROJECT_ICONS];
  if (name && Object.hasOwn(LUCIDE_ICONS, name))
    return LUCIDE_ICONS[name as keyof typeof LUCIDE_ICONS];
  return SPHERE_ICONS.star;
}

/** Sphere or project icon (icSvg): defaults to 22 px, stroke 1.8. */
export function PickIcon({
  name,
  size = 22,
  ...props
}: SvgProps & { name: PickIconName | (string & {}) | null | undefined }) {
  return <Svg inner={pickIconInner(name)} size={size} {...props} />;
}

/**
 * Glowing sphere-colored circle containing a white icon.
 * size: l — 48 (Spheres list), m — 40 (sphere selector), s — 40 with 10 px glow (Today grouping).
 */
export function Glow({
  color,
  icon,
  size = "l",
  className,
}: {
  /** Sphere color from record (#RRGGBB) */
  color: string;
  icon: string | null | undefined;
  /** xl — large icon on sphere screen (#5) */
  size?: "xl" | "l" | "m" | "s";
  className?: string;
}) {
  const box = {
    xl: { cls: "size-btn-xl glow", px: 30 },
    l: { cls: "size-btn-l glow", px: 24 },
    m: { cls: "size-btn-m glow glow-m", px: 21 },
    s: { cls: "size-btn-m glow glow-s", px: 18 },
  }[size];
  return (
    <span
      data-slot="glow"
      className={cn(
        "grid flex-none place-items-center rounded-pill text-white",
        box.cls,
        className,
      )}
      style={{ "--glow-c": color } as CSSProperties}
    >
      <PickIcon name={icon} size={box.px} />
    </span>
  );
}

// Значки прототипа React-компонентами (П3.2, #188).
// <Icon> — svgOf() из app/js/today.js; <PickIcon> — icSvg() из app/js/spheres.js;
// <Glow> — светящийся кружок цветом сферы (glow() там же).
import type { ComponentProps, CSSProperties } from "react";
import { cn } from "~/lib/utils";
import {
  FILLED,
  LUCIDE_ICONS,
  type PickIconName,
  PROJECT_ICONS,
  SPHERE_ICONS,
  UI_ICONS,
  type UiIconName,
} from "./paths";

type SvgProps = Omit<ComponentProps<"svg">, "children" | "stroke" | "name"> & {
  /** Ширина и высота в px, как у svgOf(inner, s) в прототипе */
  size?: number;
  /** Толщина линии, как у svgOf(inner, s, w) */
  stroke?: number;
};

/** Голый svg 24×24 с обводкой currentColor. inner — строка из paths.ts (свои константы, не данные). */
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
      // oxlint-disable-next-line react/no-danger -- только константы из paths.ts
      dangerouslySetInnerHTML={{ __html: inner }}
      {...props}
    />
  );
}

/** Значок интерфейса: <Icon name="plus" size={18} stroke={2} />. По умолчанию 20 px, линия 1.8. */
export function Icon({ name, ...props }: SvgProps & { name: UiIconName }) {
  return <Svg inner={UI_ICONS[name]} filled={FILLED.has(name)} {...props} />;
}

/** Внутренность значка сферы или проекта по ключу из данных; незнакомый ключ — звезда. */
export function pickIconInner(name: string | null | undefined): string {
  if (name && Object.hasOwn(SPHERE_ICONS, name))
    return SPHERE_ICONS[name as keyof typeof SPHERE_ICONS];
  if (name && Object.hasOwn(PROJECT_ICONS, name))
    return PROJECT_ICONS[name as keyof typeof PROJECT_ICONS];
  if (name && Object.hasOwn(LUCIDE_ICONS, name))
    return LUCIDE_ICONS[name as keyof typeof LUCIDE_ICONS];
  return SPHERE_ICONS.star;
}

/** Значок сферы или проекта (icSvg): по умолчанию 22 px, линия 1.8. */
export function PickIcon({
  name,
  size = 22,
  ...props
}: SvgProps & { name: PickIconName | (string & {}) | null | undefined }) {
  return <Svg inner={pickIconInner(name)} size={size} {...props} />;
}

/**
 * Светящийся кружок цветом сферы, внутри — белый значок.
 * size: l — 48 (список сфер), m — 40 (набор сфер), s — 40 с ореолом 10 (группа на «Сегодня»).
 */
export function Glow({
  color,
  icon,
  size = "l",
  className,
}: {
  /** Цвет сферы из данных (#RRGGBB) */
  color: string;
  icon: string | null | undefined;
  /** xl — крупный значок на экране сферы (#5) */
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

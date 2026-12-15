// Icon picker groups, Lucide additions (#95), and fallback icon resolution.
// Prototype parity check against prototype lives in git history (#434).
import { expect, test } from "bun:test";
import { pickIconInner } from "./icon";
import { LUCIDE_IN_GROUPS } from "./lucide";
import { ICON_GROUPS, LUCIDE_ICONS, PROJECT_ICONS, PROTO_ICON_GROUPS, SPHERE_ICONS } from "./paths";

test("icon picker sheet has prototype groups followed by Lucide icons (#95)", () => {
  expect(ICON_GROUPS.map(([g]) => g)).toEqual(PROTO_ICON_GROUPS.map(([g]) => g));
  for (const [i, [group, keys]] of ICON_GROUPS.entries()) {
    const proto = PROTO_ICON_GROUPS[i]![1];
    expect(keys.slice(0, proto.length)).toEqual([...proto]);
    expect(keys.slice(proto.length)).toEqual([...(LUCIDE_IN_GROUPS[group] ?? [])]);
  }
  const all = ICON_GROUPS.flatMap(([, keys]) => keys);
  expect(new Set(all).size).toBe(all.length);
  const known = new Set([
    ...Object.keys(SPHERE_ICONS),
    ...Object.keys(PROJECT_ICONS),
    ...Object.keys(LUCIDE_ICONS),
  ]);
  expect(all.filter((k) => !known.has(k))).toEqual([]);
  // Every new icon is selectable in the picker
  expect(Object.keys(LUCIDE_ICONS).filter((k) => !all.includes(k as never))).toEqual([]);
  expect(Object.keys(LUCIDE_IN_GROUPS).filter((g) => !ICON_GROUPS.some(([n]) => n === g))).toEqual(
    [],
  );
});

test("Lucide icons do not collide with prototype keys and contain valid SVG shape elements only", () => {
  const old = new Set([...Object.keys(SPHERE_ICONS), ...Object.keys(PROJECT_ICONS)]);
  expect(Object.keys(LUCIDE_ICONS).filter((k) => old.has(k))).toEqual([]);
  for (const inner of Object.values(LUCIDE_ICONS)) {
    // Markup goes into innerHTML: permit path, circle, rect, line, polyline, polygon, ellipse only
    expect(inner).toMatch(
      /^(<(path|circle|rect|line|polyline|polygon|ellipse)( [a-z-]+="[^"<>]*")+\/>)+$/,
    );
  }
});

test("unknown icon key falls back to star, matching icSvg()", () => {
  expect(pickIconInner("nope")).toBe(SPHERE_ICONS.star);
  expect(pickIconInner(null)).toBe(SPHERE_ICONS.star);
  expect(pickIconInner("toString")).toBe(SPHERE_ICONS.star);
  expect(pickIconInner("paw")).toBe(SPHERE_ICONS.paw);
  expect(pickIconInner("game")).toBe(PROJECT_ICONS.game);
  expect(pickIconInner("stethoscope")).toBe(LUCIDE_ICONS.stethoscope);
});

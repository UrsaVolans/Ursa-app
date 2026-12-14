// Icons 1:1 with the prototype (P3.2): checked against app/js/spheres.js, today.js, and projects.js.
// Added Lucide icons (#95) appear at the end of existing groups while keeping old keys intact.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pickIconInner } from "./icon";
import { LUCIDE_IN_GROUPS } from "./lucide";
import {
  ICON_GROUPS,
  LUCIDE_ICONS,
  PROJECT_ICONS,
  PROTO_ICON_GROUPS,
  SPHERE_ICONS,
  UI_ICONS,
} from "./paths";

const app = join(import.meta.dir, "../../../../app/js");
const read = (f: string) => readFileSync(join(app, f), "utf8");

/** Parse `const NAME = { key: '<svg…>', … }` from a prototype JS file */
function protoObject(src: string, name: string): Record<string, string> {
  const body = src.match(new RegExp(`const ${name} = \\{([\\s\\S]*?)\\n?\\};`))![1]!;
  return Object.fromEntries(
    [...body.matchAll(/(\w+):'((?:[^'\\]|\\.)*)'/g)].map((m) => [m[1], m[2]]),
  );
}

test("sphere and project icons match prototype", () => {
  const spheres = read("spheres.js");
  expect<Record<string, string>>({ ...SPHERE_ICONS }).toEqual(protoObject(spheres, "ICONS"));
  expect<Record<string, string>>({ ...PROJECT_ICONS }).toEqual(protoObject(spheres, "PIC"));
});

test("GIC UI icons match prototype", () => {
  const gic = protoObject(read("today.js"), "GIC");
  expect<string>(UI_ICONS.plus).toBe(gic.plus!);
  expect<string>(UI_ICONS.check).toBe(gic.check!);
  expect<string>(UI_ICONS.chevronUp).toBe(gic.chevron!);
  expect<string>(UI_ICONS.none).toBe(gic.none!);
  expect<string>(UI_ICONS.now).toBe(gic.now!);
  expect<string>(UI_ICONS.later).toBe(gic.later!);
});

test("prototype groups match PIC_GROUPS", () => {
  const raw = read("projects.js").match(/const PIC_GROUPS = (\[.*?\]\]);/)![1]!;
  expect(PROTO_ICON_GROUPS).toEqual(JSON.parse(raw.replaceAll("'", '"')));
});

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

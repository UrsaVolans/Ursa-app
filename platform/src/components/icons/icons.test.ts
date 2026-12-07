// Значки один в один с прототипом (П3.2): сверяем с app/js/spheres.js, today.js и projects.js.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pickIconInner } from "./icon";
import { ICON_GROUPS, PROJECT_ICONS, SPHERE_ICONS, UI_ICONS } from "./paths";

const app = join(import.meta.dir, "../../../../app/js");
const read = (f: string) => readFileSync(join(app, f), "utf8");

/** const NAME = { key:'<svg…>', … } из файла прототипа */
function protoObject(src: string, name: string): Record<string, string> {
  const body = src.match(new RegExp(`const ${name} = \\{([\\s\\S]*?)\\n?\\};`))![1]!;
  return Object.fromEntries(
    [...body.matchAll(/(\w+):'((?:[^'\\]|\\.)*)'/g)].map((m) => [m[1], m[2]]),
  );
}

test("значки сфер и проектов совпадают с прототипом", () => {
  const spheres = read("spheres.js");
  expect<Record<string, string>>({ ...SPHERE_ICONS }).toEqual(protoObject(spheres, "ICONS"));
  expect<Record<string, string>>({ ...PROJECT_ICONS }).toEqual(protoObject(spheres, "PIC"));
});

test("значки GIC совпадают с прототипом", () => {
  const gic = protoObject(read("today.js"), "GIC");
  expect<string>(UI_ICONS.plus).toBe(gic.plus!);
  expect<string>(UI_ICONS.check).toBe(gic.check!);
  expect<string>(UI_ICONS.chevronUp).toBe(gic.chevron!);
  expect<string>(UI_ICONS.none).toBe(gic.none!);
  expect<string>(UI_ICONS.now).toBe(gic.now!);
  expect<string>(UI_ICONS.later).toBe(gic.later!);
});

test("группы шторки «Выбор иконки» — как PIC_GROUPS", () => {
  const raw = read("projects.js").match(/const PIC_GROUPS = (\[.*?\]\]);/)![1]!;
  expect(ICON_GROUPS).toEqual(JSON.parse(raw.replaceAll("'", '"')));
  const known = new Set([...Object.keys(SPHERE_ICONS), ...Object.keys(PROJECT_ICONS)]);
  expect(ICON_GROUPS.flatMap(([, keys]) => keys).filter((k) => !known.has(k))).toEqual([]);
});

test("незнакомый значок — звезда, как в icSvg()", () => {
  expect(pickIconInner("nope")).toBe(SPHERE_ICONS.star);
  expect(pickIconInner(null)).toBe(SPHERE_ICONS.star);
  expect(pickIconInner("toString")).toBe(SPHERE_ICONS.star);
  expect(pickIconInner("paw")).toBe(SPHERE_ICONS.paw);
  expect(pickIconInner("game")).toBe(PROJECT_ICONS.game);
});

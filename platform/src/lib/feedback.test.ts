import { expect, test } from "bun:test";
import { screenForPath } from "./feedback";

test("название открытого раздела — как у экранов прототипа", () => {
  const cases: [string, string][] = [
    ["/", "Сегодня"],
    ["/projects", "Проекты"],
    ["/projects/", "Проекты"],
    ["/projects/demo", "Проект"],
    ["/projects/demo/milestones", "Проект"],
    ["/spheres", "Сферы"],
    ["/spheres/", "Сферы"],
    ["/menu", "Меню"],
    ["/menu/", "Меню"],
    ["/habits", "Привычки"],
    ["/habits/", "Привычки"],
    ["/habits/demo", "Привычки"],
    ["/diary", "Дневник"],
    ["/diary/", "Дневник"],
    ["/unknown", "Сегодня"],
  ];
  for (const [path, title] of cases) expect(screenForPath(path)).toBe(title);
});

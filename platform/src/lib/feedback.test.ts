import { expect, test } from "bun:test";
import { screenForPath } from "./feedback";

test("open section name maps routes to English screen titles", () => {
  const cases: [string, string][] = [
    ["/", "Today"],
    ["/projects", "Projects"],
    ["/projects/", "Projects"],
    ["/projects/demo", "Project"],
    ["/projects/demo/milestones", "Project"],
    ["/spheres", "Spheres"],
    ["/spheres/", "Spheres"],
    ["/spheres/demo", "Sphere"],
    ["/menu", "Menu"],
    ["/menu/", "Menu"],
    ["/habits", "Habits"],
    ["/habits/", "Habits"],
    ["/habits/demo", "Habits"],
    ["/notes", "Notes"],
    ["/agents", "Agents"],
    ["/data", "Data & backups"],
    ["/diary", "Diary"],
    ["/diary/", "Diary"],
    ["/unknown", "Today"],
  ];
  for (const [path, title] of cases) expect(screenForPath(path)).toBe(title);
});

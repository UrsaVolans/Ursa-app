import { describe, expect, test } from "bun:test";
import {
  hasLiveSphere,
  inInboxSheet,
  inboxGroups,
  isInboxTask,
  isSomedayTask,
  readIbSort,
  type InboxTask,
} from "./inbox";
import type { BoardProject } from "./today-board";

const spheres = new Map([
  ["s1", { id: "s1", deletedAt: null }],
  ["s-gone", { id: "s-gone", deletedAt: new Date("2026-01-01") }],
]);

const projects = new Map<string, BoardProject>([
  ["p1", { id: "p1", title: "Проект", status: "active", deletedAt: null }],
  ["p-frozen", { id: "p-frozen", title: "Сон", status: "frozen", deletedAt: null }],
]);

function t(partial: Partial<InboxTask> & { id: string }): InboxTask {
  return {
    title: partial.title ?? partial.id,
    note: "",
    date: null,
    dayPart: "any",
    status: "open",
    order: 1,
    projectId: null,
    deletedAt: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    sphereIds: [],
    ...partial,
  };
}

describe("входящие и когда-нибудь", () => {
  test("без сфер и проекта — во входящих; с живой сферой — нет", () => {
    expect(isInboxTask(t({ id: "a" }), spheres)).toBe(true);
    expect(isInboxTask(t({ id: "b", sphereIds: ["s1"] }), spheres)).toBe(false);
    expect(isInboxTask(t({ id: "c", sphereIds: ["s-gone"] }), spheres)).toBe(true);
    expect(isInboxTask(t({ id: "d", projectId: "p1" }), spheres)).toBe(false);
  });

  test("без даты — в когда-нибудь; из замороженного проекта — нет", () => {
    expect(isSomedayTask(t({ id: "a" }), projects)).toBe(true);
    expect(isSomedayTask(t({ id: "b", date: "2026-12-08" }), projects)).toBe(false);
    expect(isSomedayTask(t({ id: "c", projectId: "p-frozen" }), projects)).toBe(false);
  });

  test("с датой, но без сферы/проекта — в шторке (входящие)", () => {
    const dated = t({ id: "x", date: "2026-12-08" });
    expect(inInboxSheet(dated, spheres, projects)).toBe(true);
    expect(hasLiveSphere(dated, spheres)).toBe(false);
  });

  test("сортировка: последние, по дате, по сфере", () => {
    const items = [
      t({ id: "old", createdAt: "2026-12-01T10:00:00.000Z", date: "2026-12-10" }),
      t({ id: "new", createdAt: "2026-12-05T10:00:00.000Z" }),
      t({
        id: "mid",
        createdAt: "2026-12-03T10:00:00.000Z",
        date: "2026-12-09",
        sphereIds: ["s1"],
      }),
    ];
    expect(inboxGroups(items, "new", [], []).flatMap((g) => g.items.map((x) => x.id))).toEqual([
      "new",
      "mid",
      "old",
    ]);
    expect(inboxGroups(items, "date", [], []).flatMap((g) => g.items.map((x) => x.id))).toEqual([
      "mid",
      "old",
      "new",
    ]);
    const bySphere = inboxGroups(
      items,
      "sphere",
      [
        {
          id: "s1",
          title: "Здоровье",
          color: "#4CC38A",
          order: 1,
          deletedAt: null,
        },
      ],
      [],
    );
    expect(bySphere.map((g) => g.title)).toEqual(["Здоровье", "Без сферы"]);
    expect(bySphere[0]!.items.map((x) => x.id)).toEqual(["mid"]);
  });

  test("readIbSort — по умолчанию new", () => {
    expect(readIbSort(null)).toBe("new");
    expect(readIbSort("date")).toBe("date");
    expect(readIbSort("нет")).toBe("new");
  });
});

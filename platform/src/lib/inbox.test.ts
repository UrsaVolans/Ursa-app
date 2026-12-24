import { describe, expect, test } from "bun:test";
import {
  hasLiveSphere,
  inboxDate,
  inboxGroups,
  inInboxSheet,
  isInboxTask,
  isSomedayTask,
  type InboxTask,
} from "./inbox";
import type { BoardProject } from "./today-board";

const spheres = new Map([
  ["s1", { id: "s1", deletedAt: null }],
  ["s-gone", { id: "s-gone", deletedAt: new Date("2026-01-01") }],
]);

const projects = new Map<string, BoardProject>([
  ["p1", { id: "p1", title: "Project", status: "active", deletedAt: null }],
  ["p-frozen", { id: "p-frozen", title: "Sleep", status: "frozen", deletedAt: null }],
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

describe("inbox and someday", () => {
  test("without spheres or project → inbox; with active sphere → not in inbox", () => {
    expect(isInboxTask(t({ id: "a" }), spheres)).toBe(true);
    expect(isInboxTask(t({ id: "b", sphereIds: ["s1"] }), spheres)).toBe(false);
    expect(isInboxTask(t({ id: "c", sphereIds: ["s-gone"] }), spheres)).toBe(true);
    expect(isInboxTask(t({ id: "d", projectId: "p1" }), spheres)).toBe(false);
  });

  test("dateless → someday; from frozen project → excluded", () => {
    expect(isSomedayTask(t({ id: "a" }), projects)).toBe(true);
    expect(isSomedayTask(t({ id: "b", date: "2026-12-08" }), projects)).toBe(false);
    expect(isSomedayTask(t({ id: "c", projectId: "p-frozen" }), projects)).toBe(false);
  });

  test("the sheet lists tasks without a project that have no date or no sphere", () => {
    const listed = (extra: Partial<InboxTask>) => inInboxSheet(t({ id: "x", ...extra }), spheres);
    expect(listed({ date: "2026-12-08" })).toBe(true);
    expect(listed({ sphereIds: ["s1"] })).toBe(true);
    expect(listed({ date: "2026-12-08", sphereIds: ["s1"] })).toBe(false);
    expect(listed({ projectId: "p1" })).toBe(false);
    expect(listed({ status: "done" })).toBe(false);
    expect(hasLiveSphere(t({ id: "x" }), spheres)).toBe(false);
  });

  test("added today and earlier, the newest first in both", () => {
    const items = [
      t({ id: "old", createdAt: "2026-12-01T10:00:00.000Z" }),
      t({ id: "first", createdAt: "2026-12-05T08:00:00.000Z" }),
      t({ id: "second", createdAt: "2026-12-05T10:00:00.000Z" }),
      t({ id: "mid", createdAt: "2026-12-03T10:00:00.000Z" }),
    ];
    const { added, earlier } = inboxGroups(items, "2026-12-05");
    expect(added.map((x) => x.id)).toEqual(["second", "first"]);
    expect(earlier.map((x) => x.id)).toEqual(["mid", "old"]);
  });

  test("date at the edge of a row", () => {
    expect(inboxDate("2026-12-05", "2026-12-05")).toBe("Today");
    expect(inboxDate("2026-12-06", "2026-12-05")).toBe("Tomorrow");
    expect(inboxDate("2026-12-25", "2026-12-05")).toBe("25 Dec");
  });
});

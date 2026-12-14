import { describe, expect, test } from "bun:test";
import { PendingRows } from "./pending-rows";

type R = { id: string; title: string; updatedAt: number };
const upsert = (list: R[], row: R) => PendingRows.restore(list, row.id, row);

describe("single-record rollback (#325)", () => {
  test("first edit succeeds, second fails — keeps server response rather than stale snapshot", () => {
    const p = new PendingRows<R>();
    const original: R = { id: "a", title: "было", updatedAt: 1 };
    const other: R = { id: "b", title: "соседняя", updatedAt: 1 };
    let list = [original, other];

    // Both edits queued; onMutate ran immediately for both.
    p.begin("a", list[0]);
    list = upsert(list, { ...original, title: "правка 1" });
    p.begin("a", list[0]);
    list = upsert(list, { ...original, title: "правка 2" });
    // While waiting, another edit updated the sibling record — rollback leaves it untouched.
    list = upsert(list, { ...other, title: "соседняя новая", updatedAt: 3 });

    // First edit succeeded: server returned new updatedAt.
    const saved: R = { id: "a", title: "правка 1", updatedAt: 2 };
    p.confirm("a", saved);
    list = upsert(list, saved);
    p.end("a");

    // Second edit failed.
    list = PendingRows.restore(list, "a", p.fallback("a"));
    p.end("a");

    expect(list.find((r) => r.id === "a")).toEqual(saved);
    expect(list.find((r) => r.id === "b")?.title).toBe("соседняя новая");
  });

  test("both fail — restores state from before the first edit", () => {
    const p = new PendingRows<R>();
    const original: R = { id: "a", title: "было", updatedAt: 1 };
    let list = [original];
    p.begin("a", list[0]);
    list = upsert(list, { ...original, title: "правка 1" });
    p.begin("a", list[0]);
    list = upsert(list, { ...original, title: "правка 2" });

    list = PendingRows.restore(list, "a", p.fallback("a"));
    p.end("a");
    list = PendingRows.restore(list, "a", p.fallback("a"));
    p.end("a");
    expect(list).toEqual([original]);
  });

  test("unsaved new record is removed from the list", () => {
    const p = new PendingRows<R>();
    let list: R[] = [];
    p.begin("n", undefined);
    list = upsert(list, { id: "n", title: "новая", updatedAt: 0 });
    list = PendingRows.restore(list, "n", p.fallback("n"));
    p.end("n");
    expect(list).toEqual([]);
  });

  test("after queue drains, record is forgotten and next edit snapshots fresh state", () => {
    const p = new PendingRows<R>();
    p.begin("a", { id: "a", title: "1", updatedAt: 1 });
    p.end("a");
    p.begin("a", { id: "a", title: "2", updatedAt: 2 });
    expect(p.fallback("a")?.title).toBe("2");
  });
});

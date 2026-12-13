import { describe, expect, test } from "bun:test";
import { PendingRows } from "./pending-rows";

type R = { id: string; title: string; updatedAt: number };
const upsert = (list: R[], row: R) => PendingRows.restore(list, row.id, row);

describe("откат одной записи (#325)", () => {
  test("первая правка прошла, вторая упала — остаётся ответ сервера, а не старый снимок", () => {
    const p = new PendingRows<R>();
    const original: R = { id: "a", title: "было", updatedAt: 1 };
    const other: R = { id: "b", title: "соседняя", updatedAt: 1 };
    let list = [original, other];

    // Обе правки встали в очередь, onMutate сработал сразу у обеих.
    p.begin("a", list[0]);
    list = upsert(list, { ...original, title: "правка 1" });
    p.begin("a", list[0]);
    list = upsert(list, { ...original, title: "правка 2" });
    // Пока ждали, соседнюю запись поменяли (другая правка) — откат её не трогает.
    list = upsert(list, { ...other, title: "соседняя новая", updatedAt: 3 });

    // Первая прошла: сервер поставил новое «изменено».
    const saved: R = { id: "a", title: "правка 1", updatedAt: 2 };
    p.confirm("a", saved);
    list = upsert(list, saved);
    p.end("a");

    // Вторая упала.
    list = PendingRows.restore(list, "a", p.fallback("a"));
    p.end("a");

    expect(list.find((r) => r.id === "a")).toEqual(saved);
    expect(list.find((r) => r.id === "b")?.title).toBe("соседняя новая");
  });

  test("обе упали — возвращается то, что было до первой", () => {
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

  test("новая запись не сохранилась — убирается из списка", () => {
    const p = new PendingRows<R>();
    let list: R[] = [];
    p.begin("n", undefined);
    list = upsert(list, { id: "n", title: "новая", updatedAt: 0 });
    list = PendingRows.restore(list, "n", p.fallback("n"));
    p.end("n");
    expect(list).toEqual([]);
  });

  test("после конца очереди запись забыта, следующая правка берёт свежий снимок", () => {
    const p = new PendingRows<R>();
    p.begin("a", { id: "a", title: "1", updatedAt: 1 });
    p.end("a");
    p.begin("a", { id: "a", title: "2", updatedAt: 2 });
    expect(p.fallback("a")?.title).toBe("2");
  });
});

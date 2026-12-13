import { describe, expect, test } from "bun:test";
import {
  dateForWhen,
  nextOrderInPart,
  orderSheetSpheres,
  taskPresetFromText,
  visibleSheetSpheres,
  whenKeyOf,
} from "./task-sheet";

describe("когда", () => {
  test("ключ и дата", () => {
    expect(whenKeyOf("2026-12-08", "2026-12-08")).toBe("today");
    expect(whenKeyOf("2026-12-09", "2026-12-08")).toBe("tomorrow");
    expect(whenKeyOf(null, "2026-12-08")).toBe("none");
    expect(whenKeyOf("2026-12-20", "2026-12-08")).toBe("custom");
    expect(dateForWhen("today", "2026-12-08")).toBe("2026-12-08");
    expect(dateForWhen("tomorrow", "2026-12-08")).toBe("2026-12-09");
    expect(dateForWhen("none")).toBe(null);
  });
});

describe("сферы в шторке", () => {
  test("показаны выбранные и до 3 недавних", () => {
    const live = ["a", "b", "c", "d", "e", "f"];
    const { shown, order } = orderSheetSpheres(live, new Set(["c"]), ["f", "e", "d", "a"]);
    expect([...shown]).toEqual(["c", "f", "e", "d"]);
    expect(order.slice(0, 4)).toEqual(["c", "f", "e", "d"]);
    expect(visibleSheetSpheres(live, new Set(["c"]), shown, false, order)).toEqual([
      "c",
      "f",
      "e",
      "d",
    ]);
    expect(visibleSheetSpheres(live, new Set(["c"]), shown, true, order)).toHaveLength(6);
  });
});

describe("порядок в части дня", () => {
  test("следующий order", () => {
    const tasks = [
      { id: "1", date: "2026-12-08", dayPart: "morning", order: 2, deletedAt: null },
      { id: "2", date: "2026-12-08", dayPart: "morning", order: 5, deletedAt: null },
      { id: "3", date: "2026-12-08", dayPart: "day", order: 9, deletedAt: null },
    ];
    expect(nextOrderInPart(tasks, "2026-12-08", "morning")).toBe(6);
    expect(nextOrderInPart(tasks, "2026-12-08", "morning", "2")).toBe(3);
  });
});

describe("текст из другой шторки (#338)", () => {
  test("короткий — в название", () => {
    expect(taskPresetFromText("  купить хлеб ")).toEqual({ title: "купить хлеб", note: "" });
  });
  test("несколько строк — первая в название, остальное в описание", () => {
    expect(taskPresetFromText("позвонить\nспросить про сроки\nи цену")).toEqual({
      title: "позвонить",
      note: "спросить про сроки\nи цену",
    });
  });
  test("длинная строка — хвост не теряется", () => {
    const long = "а".repeat(250);
    const { title, note } = taskPresetFromText(long);
    expect(title).toHaveLength(200);
    expect(title + note).toBe(long);
  });
  test("пусто", () => {
    expect(taskPresetFromText("   ")).toEqual({ title: "", note: "" });
  });
});

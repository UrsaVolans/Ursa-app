import { describe, expect, test } from "bun:test";
import { addMonths, calendarMonths, earliestDay, monthDays, monthGrid } from "./calendar";
import { today as ursaToday } from "./dates";

describe("месяцы (#110)", () => {
  test("addMonths: вперёд и назад через границу года", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-12", 12)).toBe("2027-12");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
    expect(addMonths("2026-03", -15)).toBe("2024-12");
    expect(addMonths("2026-05", 0)).toBe("2026-05");
  });

  test("дни месяца: 31, 30, февраль обычный и високосный", () => {
    expect(monthDays("2026-12")).toHaveLength(31);
    expect(monthDays("2026-11")).toHaveLength(30);
    expect(monthDays("2026-02")).toHaveLength(28);
    expect(monthDays("2028-02")).toHaveLength(29);
    expect(monthDays("2026-12")[0]).toBe("2026-12-01");
    expect(monthDays("2026-12").at(-1)).toBe("2026-12-31");
  });
});

describe("сетка месяца с понедельника (#110)", () => {
  test("декабрь 2026 начинается во вторник — одна пустая клетка, 5 строк", () => {
    expect(monthGrid("2026-12")).toMatchObject({ lead: 1, rows: 5 });
  });

  test("1-е в понедельник — без пустых клеток", () => {
    // 1 июня 2026 — понедельник
    expect(monthGrid("2026-06").lead).toBe(0);
  });

  test("1-е в воскресенье — 6 пустых клеток и 6 строк", () => {
    // 1 ноября 2026 — воскресенье
    expect(monthGrid("2026-11")).toMatchObject({ lead: 6, rows: 6 });
  });

  test("февраль с понедельника в невисокосный год — ровно 4 строки", () => {
    // 1 февраля 2027 — понедельник
    expect(monthGrid("2027-02")).toMatchObject({ lead: 0, rows: 4 });
  });
});

describe("диапазон ленты (#110)", () => {
  const today = "2026-12-11";

  test("самый ранний день — без пустых и кривых значений", () => {
    expect(earliestDay(["2026-12-10", null, "2025-03-02", undefined, "", "2025-13-01"])).toBe(
      "2025-03-02",
    );
    expect(earliestDay([null, undefined])).toBeNull();
  });

  test("от месяца самого раннего дела до +12 месяцев от сегодня", () => {
    const months = calendarMonths({ earliest: "2026-09-20", today, selected: today });
    expect(months[0]).toBe("2026-09");
    expect(months.at(-1)).toBe("2027-12");
    expect(months).toHaveLength(16);
  });

  test("дел раньше нет — лента с месяца сегодня", () => {
    const months = calendarMonths({ earliest: null, today, selected: today });
    expect(months[0]).toBe("2026-12");
    expect(months).toHaveLength(13);
  });

  test("выбранный день вне диапазона — его месяц всё равно в ленте", () => {
    expect(calendarMonths({ earliest: null, today, selected: "2026-07-01" })[0]).toBe("2026-07");
    expect(calendarMonths({ earliest: null, today, selected: "2028-02-14" }).at(-1)).toBe(
      "2028-02",
    );
  });

  test("сегодня с 4:00: 1 января в 1:30 по Финляндии — лента ещё с декабря", () => {
    const now = ursaToday(new Date("2027-01-01T01:30:00+02:00"));
    expect(now).toBe("2026-12-31");
    const months = calendarMonths({ earliest: null, today: now, selected: now });
    expect(months[0]).toBe("2026-12");
    expect(months.at(-1)).toBe("2027-12");
  });
});

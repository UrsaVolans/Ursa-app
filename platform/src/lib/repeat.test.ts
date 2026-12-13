import { describe, expect, test } from "bun:test";
import {
  cleanRule,
  currentOccurrence,
  editFromDay,
  editedSeriesState,
  lastOccurrence,
  nextOccurrence,
  occurrencesBetween,
  occursOn,
  planRepeatEdit,
  presetOf,
  presetRule,
  reopenedSeries,
  retargetRule,
  repeatLabel,
  seriesOver,
  repeatShownOn,
  repeatStateOn,
  type RepeatRule,
  type RepeatSeries,
  toggleDay,
} from "./repeat";

// 2026-12-07 — понедельник. Всё выдуманное.
const MON = "2026-12-07";
const daily: RepeatRule = { unit: "day", every: 1 };

describe("расписание", () => {
  test("каждый день — с начала и дальше, раньше начала нет", () => {
    expect(occursOn(daily, MON, MON)).toBe(true);
    expect(occursOn(daily, MON, "2026-12-08")).toBe(true);
    expect(occursOn(daily, MON, "2026-12-06")).toBe(false);
  });

  test("каждые 3 дня", () => {
    const rule = { unit: "day", every: 3 } as const;
    expect(occurrencesBetween(rule, MON, MON, "2026-12-16")).toEqual([
      "2026-12-07",
      "2026-12-10",
      "2026-12-13",
      "2026-12-16",
    ]);
  });

  test("по дням недели: пн, ср, пт", () => {
    const rule: RepeatRule = { unit: "week", every: 1, weekdays: [0, 2, 4] };
    expect(occurrencesBetween(rule, MON, MON, "2026-12-13")).toEqual([
      "2026-12-07",
      "2026-12-09",
      "2026-12-11",
    ]);
  });

  test("каждую неделю без дней — в день недели начала; каждые 2 недели", () => {
    expect(occurrencesBetween({ unit: "week", every: 1 }, "2026-12-09", MON, "2026-12-23")).toEqual(
      ["2026-12-09", "2026-12-16", "2026-12-23"],
    );
    const biweekly: RepeatRule = { unit: "week", every: 2, weekdays: [0] };
    expect(occurrencesBetween(biweekly, MON, MON, "2027-01-04")).toEqual([
      "2026-12-07",
      "2026-12-21",
      "2027-01-04",
    ]);
  });

  test("число месяца: 31-е в коротком месяце — последний день", () => {
    const rule: RepeatRule = { unit: "month", every: 1, monthDay: 31 };
    expect(occurrencesBetween(rule, "2027-01-01", "2027-01-01", "2027-04-30")).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
    ]);
  });

  test("каждый месяц без числа — число начала", () => {
    expect(occurrencesBetween({ unit: "month", every: 1 }, MON, MON, "2027-02-28")).toEqual([
      "2026-12-07",
      "2027-01-07",
      "2027-02-07",
    ]);
  });

  test("каждый год; 29 февраля в невисокосный год — 28-е", () => {
    const rule: RepeatRule = { unit: "year", every: 1 };
    expect(occursOn(rule, "2028-02-29", "2029-02-28")).toBe(true);
    expect(occursOn(rule, "2028-02-29", "2032-02-29")).toBe(true);
    expect(occursOn(rule, MON, "2027-12-07")).toBe(true);
    expect(occursOn(rule, MON, "2027-12-08")).toBe(false);
  });
});

describe("конец повтора", () => {
  test("каждый день до даты — последний раз в эту дату, дальше нет", () => {
    const rule: RepeatRule = { unit: "day", every: 1, until: "2026-12-10" };
    expect(lastOccurrence(rule, MON)).toBe("2026-12-10");
    expect(occursOn(rule, MON, "2026-12-10")).toBe(true);
    expect(occursOn(rule, MON, "2026-12-11")).toBe(false);
    expect(nextOccurrence(rule, MON, "2026-12-11")).toBeNull();
  });

  test("N раз: лекарства каждый день ровно три недели", () => {
    const rule: RepeatRule = { unit: "day", every: 1, count: 21 };
    expect(lastOccurrence(rule, MON)).toBe("2026-12-27");
    expect(occurrencesBetween(rule, MON, MON, "2027-12-31")).toHaveLength(21);
    expect(occursOn(rule, MON, "2026-12-28")).toBe(false);
  });

  test("N раз по дням недели считает только настоящие разы", () => {
    const rule: RepeatRule = { unit: "week", every: 1, weekdays: [0, 2, 4], count: 4 };
    // Начало во вторник: ср, пт, пн, ср.
    expect(lastOccurrence(rule, "2026-12-08")).toBe("2026-12-16");
  });

  test("серия кончилась: последний раз прошёл или отмечен; без конца — никогда", () => {
    const pills = { date: MON, repeat: { unit: "day", every: 1, count: 3 } as RepeatRule };
    expect(seriesOver(pills, "2026-12-09")).toBe(false);
    expect(seriesOver({ ...pills, repeatDone: ["2026-12-09"] }, "2026-12-09")).toBe(true);
    expect(seriesOver(pills, "2026-12-10")).toBe(true);
    expect(seriesOver({ date: MON, repeat: daily }, "2030-01-01")).toBe(false);
  });

  test("правка на месте: кончившаяся серия остаётся сделанной, продлённая — открывается", () => {
    const doneAt = new Date("2026-12-09T18:00:00Z");
    const now = new Date("2026-12-12T09:00:00Z");
    const pills = {
      date: MON,
      repeat: { unit: "day", every: 1, count: 3 } as RepeatRule,
      repeatDone: [MON, "2026-12-08", "2026-12-09"],
      doneAt,
    };
    // Поменяли только название — правило то же: серия кончилась, «сделано» и прежнее время.
    expect(editedSeriesState(pills, pills.repeat, "2026-12-12", now)).toEqual({
      status: "done",
      doneAt,
    });
    // Продлили до 5 раз — последний раз впереди: открыта, без времени «сделано».
    const longer: RepeatRule = { unit: "day", every: 1, count: 5 };
    expect(editedSeriesState(pills, longer, "2026-12-10", now)).toEqual({
      status: "open",
      doneAt: null,
    });
    // Повтор сняли у кончившейся серии — остаётся сделанной.
    expect(editedSeriesState(pills, null, "2026-12-12", now).status).toBe("done");
    // Серия ещё идёт — после правки открыта.
    const running = { date: MON, repeat: daily, doneAt: null };
    expect(editedSeriesState(running, daily, "2026-12-12", now)).toEqual({
      status: "open",
      doneAt: null,
    });
  });

  test("без конца — lastOccurrence null, следующий раз всегда есть", () => {
    expect(lastOccurrence(daily, MON)).toBeNull();
    expect(nextOccurrence(daily, MON, "2030-01-01")).toBe("2030-01-01");
  });
});

describe("разы на экране", () => {
  const task = {
    date: MON,
    repeat: daily,
    repeatDone: ["2026-12-08"],
    repeatSkip: ["2026-12-09"],
  };

  test("перенесённый раз не показывается в свой день", () => {
    expect(repeatShownOn(task, "2026-12-08")).toBe(true);
    expect(repeatShownOn(task, "2026-12-09")).toBe(false);
    expect(repeatShownOn({ date: MON, repeat: null }, MON)).toBe(false);
  });

  test("сделан / пропущен (прошёл и не сделан) / впереди", () => {
    const today = "2026-12-10";
    expect(repeatStateOn(task, "2026-12-08", today)).toBe("done");
    expect(repeatStateOn(task, MON, today)).toBe("missed");
    expect(repeatStateOn(task, today, today)).toBe("open");
    expect(repeatStateOn(task, "2026-12-11", today)).toBe("open");
  });

  test("отметка задним числом и снятие — список по порядку", () => {
    expect(toggleDay(["2026-12-09"], MON)).toEqual([MON, "2026-12-09"]);
    expect(toggleDay([MON, "2026-12-09"], MON)).toEqual(["2026-12-09"]);
    expect(toggleDay(null, MON)).toEqual([MON]);
  });
});

describe("подписи и простые повторы", () => {
  test("подписи", () => {
    expect(repeatLabel(daily, MON)).toBe("Каждый день");
    expect(repeatLabel({ unit: "day", every: 3 }, MON)).toBe("Каждые 3 дня");
    expect(repeatLabel({ unit: "week", every: 1, weekdays: [0, 2, 4] }, MON)).toBe(
      "Каждую неделю: пн, ср, пт",
    );
    expect(repeatLabel({ unit: "month", every: 1 }, MON)).toBe("Каждый месяц, 7 числа");
    expect(repeatLabel({ unit: "year", every: 1 }, MON)).toBe("Каждый год, 7 декабря");
    expect(repeatLabel({ unit: "day", every: 1, count: 21 }, MON)).toBe("Каждый день · 21 раз");
    expect(repeatLabel({ unit: "day", every: 1, until: "2027-01-01" }, MON)).toBe(
      "Каждый день · до 1 января",
    );
  });

  test("простой повтор — как в выбранный день", () => {
    expect(presetRule("week", "2026-12-09")).toEqual({ unit: "week", every: 1, weekdays: [2] });
    expect(presetRule("month", "2026-12-15")).toEqual({ unit: "month", every: 1, monthDay: 15 });
    expect(presetRule("none", MON)).toBeNull();
    expect(presetOf(presetRule("week", MON), MON)).toBe("week");
    expect(presetOf({ unit: "week", every: 1, weekdays: [0, 2] }, MON)).toBeNull();
    expect(presetOf({ unit: "day", every: 1, count: 3 }, MON)).toBeNull();
    expect(presetOf(null, MON)).toBe("none");
  });

  test("правило в порядке: пределы, дни недели, один конец", () => {
    expect(
      cleanRule({ unit: "week", every: 0, weekdays: [4, 0, 4, 9], until: "2027-01-01", count: 3 }),
    ).toEqual({ unit: "week", every: 1, weekdays: [0, 4], until: "2027-01-01" });
    expect(cleanRule({ unit: "day", every: 500, monthDay: 3 })).toEqual({ unit: "day", every: 99 });
  });
});

describe("правка серии: прошлое остаётся, меняется будущее", () => {
  const series: RepeatSeries = {
    date: MON,
    repeat: daily,
    repeatDone: ["2026-12-07", "2026-12-08"],
    repeatSkip: ["2026-12-12"],
  };
  const TODAY = "2026-12-10";

  test("с какого дня: сегодня, а если сегодняшний раз тронут — завтра", () => {
    expect(editFromDay(series, TODAY, false)).toBe(TODAY);
    expect(editFromDay(series, TODAY, true)).toBe("2026-12-11");
    expect(editFromDay({ ...series, repeatDone: [TODAY] }, TODAY, false)).toBe("2026-12-11");
  });

  test("та же серия: старая кончается вчера, новая — с ближайшего раза, отметки делятся", () => {
    const plan = planRepeatEdit(series, daily, TODAY);
    expect(plan).toEqual({
      kind: "split",
      from: TODAY,
      old: {
        repeat: { unit: "day", every: 1, until: "2026-12-09" },
        repeatDone: ["2026-12-07", "2026-12-08"],
        repeatSkip: [],
      },
      next: { date: TODAY, repeat: daily, repeatDone: [], repeatSkip: ["2026-12-12"] },
    });
  });

  test("та же серия «каждые 3 дня» сохраняет шаг; «N раз» — сколько осталось", () => {
    const every3: RepeatSeries = { date: MON, repeat: { unit: "day", every: 3, count: 5 } };
    const plan = planRepeatEdit(every3, every3.repeat, TODAY);
    // Разы: 7, 10, 13, 16, 19. До 10-го был один → осталось 4, начиная с 10-го.
    expect(plan.kind === "split" && plan.next).toMatchObject({
      date: "2026-12-10",
      repeat: { unit: "day", every: 3, count: 4 },
    });
    const later = planRepeatEdit(every3, every3.repeat, "2026-12-11");
    expect(later.kind === "split" && later.next.date).toBe("2026-12-13");
  });

  test("новое правило начинается с дня правки", () => {
    const weekly: RepeatRule = { unit: "week", every: 1, weekdays: [4] };
    const plan = planRepeatEdit(series, weekly, TODAY);
    expect(plan.kind === "split" && plan.next).toMatchObject({ date: TODAY, repeat: weekly });
  });

  test("«Без повтора»: остаётся одно дело на ближайший раз, без отметок", () => {
    const plan = planRepeatEdit(series, null, TODAY);
    expect(plan.kind === "split" && plan.next).toEqual({
      date: TODAY,
      repeat: null,
      repeatDone: [],
      repeatSkip: [],
    });
  });

  test("прошлых разов нет — правим само дело", () => {
    expect(planRepeatEdit({ ...series, date: TODAY }, daily, TODAY)).toEqual({ kind: "inPlace" });
    expect(planRepeatEdit({ ...series, date: "2026-12-20" }, null, TODAY)).toEqual({
      kind: "inPlace",
    });
  });

  test("серия уже кончилась — правим само дело", () => {
    const over: RepeatSeries = {
      date: MON,
      repeat: { unit: "day", every: 1, until: "2026-12-08" },
    };
    expect(planRepeatEdit(over, over.repeat, TODAY)).toEqual({ kind: "inPlace" });
  });
});

describe("раз серии в списках без выбранного дня (#334)", () => {
  const weekly: RepeatRule = { unit: "week", every: 1, weekdays: [0] };

  test("сегодня есть раз — он; нет — ближайший впереди", () => {
    expect(currentOccurrence({ date: MON, repeat: daily }, "2026-12-12")).toBe("2026-12-12");
    expect(currentOccurrence({ date: MON, repeat: weekly }, "2026-12-12")).toBe("2026-12-14");
  });

  test("серия ещё не началась — первый раз", () => {
    expect(currentOccurrence({ date: "2026-12-20", repeat: daily }, "2026-12-12")).toBe(
      "2026-12-20",
    );
  });

  test("перенесённый раз пропускается", () => {
    const task = { date: MON, repeat: daily, repeatSkip: ["2026-12-12"] };
    expect(currentOccurrence(task, "2026-12-12")).toBe("2026-12-13");
  });

  test("впереди пусто — последний не перенесённый; без повтора — нет", () => {
    const repeat: RepeatRule = { unit: "day", every: 1, until: "2026-12-10" };
    expect(currentOccurrence({ date: MON, repeat }, "2026-12-12")).toBe("2026-12-10");
    expect(currentOccurrence({ date: MON, repeat, repeatSkip: ["2026-12-10"] }, "2026-12-12")).toBe(
      "2026-12-09",
    );
    expect(currentOccurrence({ date: MON, repeat: null }, "2026-12-12")).toBeNull();
  });
});

describe("снять «сделано» с серии из «Завершено» (#334)", () => {
  test("бесконечная серия открывается снова, отметки не трогаются", () => {
    const task = { date: MON, repeat: daily, repeatDone: [MON, "2026-12-08"] };
    expect(reopenedSeries(task, "2026-12-12")).toEqual({ repeatDone: [MON, "2026-12-08"] });
  });

  test("последний раз сегодня — с него снимается отметка", () => {
    const repeat: RepeatRule = { unit: "day", every: 1, until: "2026-12-12" };
    const task = { date: MON, repeat, repeatDone: [MON, "2026-12-12"] };
    expect(reopenedSeries(task, "2026-12-12")).toEqual({ repeatDone: [MON] });
  });

  test("серия целиком в прошлом — это история, не трогаем", () => {
    const repeat: RepeatRule = { unit: "day", every: 1, until: "2026-12-10" };
    expect(reopenedSeries({ date: MON, repeat, repeatDone: [MON] }, "2026-12-12")).toBeNull();
  });
});

describe("редкие случаи правки серии (#327)", () => {
  test("«каждый год» с 29.02: после правки в 2027 серия остаётся на 29-м в високосный год", () => {
    const leap: RepeatSeries = { date: "2024-02-29", repeat: { unit: "year", every: 1 } };
    const plan = planRepeatEdit(leap, leap.repeat, "2027-01-10");
    if (plan.kind !== "split") throw new Error("ждали деление");
    expect(plan.next.date).toBe("2027-02-28");
    const { repeat, date } = plan.next;
    expect(occursOn(repeat!, date, "2027-02-28")).toBe(true);
    expect(occursOn(repeat!, date, "2028-02-29")).toBe(true);
    expect(occursOn(repeat!, date, "2028-02-28")).toBe(false);
    expect(repeatLabel(repeat!, date)).toContain("29 февраля");
  });

  test("«каждый месяц» с 31-го без числа в правиле: после правки — снова 31-е", () => {
    const m31: RepeatSeries = { date: "2026-10-31", repeat: { unit: "month", every: 1 } };
    const plan = planRepeatEdit(m31, m31.repeat, "2026-11-10");
    if (plan.kind !== "split") throw new Error("ждали деление");
    expect(plan.next.date).toBe("2026-11-30");
    expect(occursOn(plan.next.repeat!, plan.next.date, "2026-12-31")).toBe(true);
  });

  test("новое правило у кончившейся серии — делим, прошлое не сдвигается", () => {
    const over: RepeatSeries = {
      date: "2026-12-01",
      repeat: { unit: "day", every: 1, until: "2026-12-05" },
      repeatDone: ["2026-12-02", "2026-12-04"],
    };
    const mondays = { unit: "week" as const, every: 1, weekdays: [0] };
    const plan = planRepeatEdit(over, mondays, "2026-12-14");
    expect(plan).toEqual({
      kind: "split",
      from: "2026-12-14",
      old: {
        repeat: { unit: "day", every: 1, until: "2026-12-05" },
        repeatDone: ["2026-12-02", "2026-12-04"],
        repeatSkip: [],
      },
      next: { date: "2026-12-14", repeat: mondays, repeatDone: [], repeatSkip: [] },
    });
  });
});

describe("смена даты после выбора повтора (#336)", () => {
  // 2026-12-14 — понедельник, 2026-12-15 — вторник.
  test("«Каждую неделю» переезжает на новый день недели", () => {
    const rule = presetRule("week", "2026-12-14");
    expect(retargetRule(rule, "2026-12-14", "2026-12-15")).toEqual(
      presetRule("week", "2026-12-15"),
    );
  });
  test("«Каждый месяц» переезжает на новое число", () => {
    const rule = presetRule("month", "2026-12-14");
    expect(retargetRule(rule, "2026-12-14", "2026-12-15")?.monthDay).toBe(15);
  });
  test("настроенное правило и «каждый день» не трогаем", () => {
    const custom = { unit: "week" as const, every: 1, weekdays: [2, 4] };
    expect(retargetRule(custom, "2026-12-14", "2026-12-15")).toBe(custom);
    const fixed = { unit: "month" as const, every: 1, monthDay: 1 };
    expect(retargetRule(fixed, "2026-12-14", "2026-12-15")).toBe(fixed);
    const daily = presetRule("day", "2026-12-14");
    expect(retargetRule(daily, "2026-12-14", "2026-12-15")).toBe(daily);
  });
  test("без даты или без повтора — как было", () => {
    expect(retargetRule(null, "2026-12-14", "2026-12-15")).toBeNull();
    const rule = presetRule("week", "2026-12-14");
    expect(retargetRule(rule, "2026-12-14", null)).toBe(rule);
  });
});

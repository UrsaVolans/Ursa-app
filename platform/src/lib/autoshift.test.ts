import { describe, expect, test } from "bun:test";
import { autoshiftToast, planAutoshift, type AutoshiftTask } from "./autoshift";
import { dayOf } from "./dates";
import type { BoardProject } from "./today-board";

const projects = new Map<string, BoardProject>([
  ["p-active", { id: "p-active", title: "Активный", status: "active", deletedAt: null }],
  ["p-frozen", { id: "p-frozen", title: "Заморозка", status: "frozen", deletedAt: null }],
]);

function task(partial: Partial<AutoshiftTask> & { id: string; date: string }): AutoshiftTask {
  return {
    title: partial.title ?? partial.id,
    note: "",
    dayPart: "morning",
    status: "open",
    order: 1,
    orderS: null,
    orderP: null,
    orderN: null,
    projectId: null,
    deletedAt: null,
    firstPlannedDate: partial.date,
    carriedCount: 0,
    nowDay: null,
    doneAt: null,
    rating: null,
    ...partial,
  };
}

describe("автоперенос на подставных датах (день с 4:00)", () => {
  test("дело с повтором (#84) не переносится: пропущенный раз гаснет на своём дне", () => {
    const patches = planAutoshift(
      [
        task({ id: "pills", date: "2026-12-01", repeat: { unit: "day", every: 1 } }),
        task({ id: "plain", date: "2026-12-01", firstPlannedDate: "2026-12-01" }),
      ],
      projects,
      "2026-12-03",
    );
    expect(patches.map((p) => p.id)).toEqual(["plain"]);
  });

  test("до 4:00 по Финляндии «сегодня» ещё вчера — перенос не трогает вчерашние как просроченные", () => {
    // 2026-12-08 03:30 EET = 01:30Z → день Урсы ещё 2026-12-07
    const today = dayOf("2026-12-08T01:30:00Z");
    expect(today).toBe("2026-12-07");
    const patches = planAutoshift(
      [task({ id: "a", date: "2026-12-07", firstPlannedDate: "2026-12-07" })],
      projects,
      today,
    );
    expect(patches).toEqual([]);
  });

  test("после 4:00 вчерашнее открытое → на сегодня, счётчик +1", () => {
    // 2026-12-08 04:00 EET = 02:00Z
    const today = dayOf("2026-12-08T02:00:00Z");
    expect(today).toBe("2026-12-08");
    const patches = planAutoshift(
      [
        task({
          id: "old",
          date: "2026-12-07",
          firstPlannedDate: "2026-12-07",
          carriedCount: 2,
          dayPart: "evening",
        }),
        task({ id: "done", date: "2026-12-07", status: "done" }),
        task({ id: "future", date: "2026-12-09" }),
        task({ id: "today", date: "2026-12-08" }),
      ],
      projects,
      today,
    );
    expect(patches).toEqual([
      {
        id: "old",
        date: "2026-12-08",
        firstPlannedDate: "2026-12-07",
        carriedCount: 3,
        nowDay: null,
        dayPart: "evening",
        toSomeday: false,
      },
    ]);
  });

  test("неделя с первой плановой даты → в «когда-нибудь» (дата снимается)", () => {
    const today = "2026-12-15";
    const patches = planAutoshift(
      [
        task({
          id: "week",
          date: "2026-12-14",
          firstPlannedDate: "2026-12-08",
          carriedCount: 6,
        }),
        task({
          id: "six",
          date: "2026-12-14",
          firstPlannedDate: "2026-12-09",
          carriedCount: 5,
        }),
      ],
      projects,
      today,
    );
    expect(patches.find((p) => p.id === "week")).toMatchObject({
      date: null,
      toSomeday: true,
      firstPlannedDate: "2026-12-08",
      carriedCount: 7,
    });
    expect(patches.find((p) => p.id === "six")).toMatchObject({
      date: "2026-12-15",
      toSomeday: false,
      firstPlannedDate: "2026-12-09",
    });
  });

  test("нет firstPlannedDate — отсчёт с текущей даты дела", () => {
    const patches = planAutoshift(
      [task({ id: "x", date: "2026-12-01", firstPlannedDate: null })],
      projects,
      "2026-12-08",
    );
    expect(patches[0]).toMatchObject({
      date: null,
      toSomeday: true,
      firstPlannedDate: "2026-12-01",
    });
  });

  test("дело из «Сейчас» → any и без nowDay", () => {
    const patches = planAutoshift(
      [
        task({
          id: "now",
          date: "2026-12-07",
          firstPlannedDate: "2026-12-07",
          nowDay: "2026-12-07",
          dayPart: "morning",
        }),
      ],
      projects,
      "2026-12-08",
    );
    expect(patches[0]).toMatchObject({
      date: "2026-12-08",
      nowDay: null,
      dayPart: "any",
      toSomeday: false,
    });
  });

  test("дела неактивного проекта не переносятся", () => {
    const patches = planAutoshift(
      [
        task({
          id: "frozen",
          date: "2026-12-01",
          projectId: "p-frozen",
          firstPlannedDate: "2026-12-01",
        }),
      ],
      projects,
      "2026-12-08",
    );
    expect(patches).toEqual([]);
  });

  test("тост — как в прототипе", () => {
    expect(autoshiftToast([])).toBeNull();
    expect(
      autoshiftToast([
        {
          id: "a",
          date: "2026-12-08",
          firstPlannedDate: "2026-12-07",
          carriedCount: 1,
          nowDay: null,
          dayPart: "any",
          toSomeday: false,
        },
        {
          id: "b",
          date: null,
          firstPlannedDate: "2026-12-01",
          carriedCount: 7,
          nowDay: null,
          dayPart: "any",
          toSomeday: true,
        },
      ]),
    ).toBe("Перенесено на сегодня: 1 · неделя переносов → в «когда-нибудь»: 1");
  });
});

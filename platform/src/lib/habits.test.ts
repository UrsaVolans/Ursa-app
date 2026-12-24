import { describe, expect, test } from "bun:test";
import {
  addStep,
  groupHabitsByPart,
  groupHabitsBySphere,
  habitAmount,
  habitArchiveFields,
  habitArchivedText,
  habitCell,
  habitCellMap,
  habitDaysCount,
  habitDaysText,
  habitDone,
  habitGoalText,
  habitListGroups,
  habitMarkId,
  habitMonths,
  habitMonthText,
  habitMove,
  habitOnDay,
  habitPageText,
  habitPeriod,
  habitPlanOn,
  habitPlansToSave,
  habitPlanText,
  habitStartToSave,
  habitValue,
  habitWeek,
  habitWeekDots,
  habitWeekPeriod,
  lastHabitOrder,
  liveHabits,
  markPatch,
  monthDays,
  nextHabitColor,
  periodText,
  projectHabits,
  type HabitMarkRecord,
  type HabitPlanFields,
  type HabitRecord,
} from "./habits";
import { SPHERE_COLORS } from "./spheres";

const day = "2026-12-07"; // Mon
const now = "2026-12-10"; // Thu
const stamp = "2026-11-01T09:00:00.000Z";
const EVERY = [0, 1, 2, 3, 4, 5, 6];

const H = (id: string, title: string, extra: Partial<HabitRecord> = {}): HabitRecord => ({
  id,
  title,
  kind: "yesno",
  dir: "build",
  goal: 1,
  unit: "",
  weekdays: EVERY,
  dayPart: "any",
  color: "#7B5CFA",
  sphereIds: [],
  projectId: null,
  archived: false,
  order: 1,
  createdAt: stamp,
  updatedAt: stamp,
  ...extra,
});

const marks = (list: HabitMarkRecord[]) => new Map(list.map((m) => [m.id, m]));
const mk = (habitId: string, d: string, value = 1, slip = false): HabitMarkRecord => ({
  id: habitMarkId(habitId, d),
  habitId,
  day: d,
  value,
  slip,
});

describe("marks and the goal of a day", () => {
  test("addStep never goes below 0", () => {
    expect(addStep(15, -15)).toBe(0);
    expect(addStep(3, -5)).toBe(0);
    expect(addStep(0.1, 0.2)).toBe(0.3);
  });

  test("markPatch: only a limit can be exceeded", () => {
    expect(markPatch({ dir: "build", goal: 3 }, 5)).toEqual({ value: 5, slip: false });
    expect(markPatch({ dir: "quit", goal: 3 }, 3)).toEqual({ value: 3, slip: false });
    expect(markPatch({ dir: "quit", goal: 3 }, 4)).toEqual({ value: 4, slip: true });
  });

  test("done, value and amount", () => {
    const h = H("c", "C", { kind: "count", goal: 3 });
    const m = marks([mk("c", day, 3)]);
    expect(habitDone(h, day, m, now)).toBe(true);
    expect(habitDone({ ...h, goal: 4 }, day, m, now)).toBe(false);
    expect(habitValue(m, "c", day)).toBe(3);
    expect(habitAmount(h, day, m)).toBe("3/3");
    expect(habitAmount({ ...h, kind: "time", goal: 20 }, day, m)).toBe("3 / 20");
  });

  test("a limit is kept when its day is over, with a record or without one", () => {
    const h = H("q", "Q", { dir: "quit", kind: "count", goal: 2 });
    expect(habitDone(h, day, [], now)).toBe(true);
    expect(habitDone(h, day, [mk("q", day, 2)], now)).toBe(true);
    expect(habitDone(h, day, [mk("q", day, 3, true)], now)).toBe(false);
    expect(habitDone(h, now, [], now)).toBe(false);
  });
});

describe("days of a habit", () => {
  test("habitOnDay: start, end and weekdays", () => {
    const a = H("a", "A", { startDate: "2026-11-10", weekdays: [] });
    expect(habitOnDay(a, "2026-11-09")).toBe(false);
    expect(habitOnDay(a, "2026-11-10")).toBe(true);
    const b = H("b", "B", { startDate: "2026-11-10", archived: true, endDate: "2026-11-20" });
    expect(habitOnDay(b, "2026-11-20")).toBe(true);
    expect(habitOnDay(b, "2026-11-21")).toBe(false);
    const old = H("old", "Old", { createdAt: "2026-11-10T12:00:00", startDate: null });
    expect(habitOnDay(old, "2026-11-09")).toBe(false);
    expect(habitOnDay(old, "2026-11-10")).toBe(true);
    const mon = H("mon", "Mon", { weekdays: [0] });
    expect(habitOnDay(mon, "2026-12-07")).toBe(true); // Mon
    expect(habitOnDay(mon, "2026-12-08")).toBe(false); // Tue
  });

  test("habitWeek starts on Monday", () => {
    expect(habitWeek(now)[0]).toBe("2026-12-07");
    expect(habitWeek(now)).toHaveLength(7);
  });
});

describe("plans: a change counts from today on", () => {
  const water = H("w", "Water", {
    kind: "count",
    goal: 6,
    unit: "glasses",
    startDate: "2026-12-01",
  });
  const plan = (extra: Partial<HabitPlanFields> = {}): HabitPlanFields => ({
    kind: "count",
    dir: "build",
    goal: 6,
    unit: "glasses",
    weekdays: EVERY,
    ...extra,
  });

  test("a changed goal keeps the earlier one for the days before today", () => {
    const past = habitPlansToSave(water, plan({ goal: 8 }), "2026-12-01", now);
    expect(past).toEqual([{ until: "2026-12-09", ...plan() }]);
    const h = { ...water, goal: 8, pastPlans: past };
    expect(habitPlanOn(h, "2026-12-09").goal).toBe(6);
    expect(habitPlanOn(h, now).goal).toBe(8);
    const m = [mk("w", "2026-12-09", 6), mk("w", now, 6)];
    expect(habitDone(h, "2026-12-09", m, now)).toBe(true);
    expect(habitDone(h, now, m, now)).toBe(false);
  });

  test("the habit of an earlier day can be asked about any other day", () => {
    const past = habitPlansToSave(water, plan({ goal: 8 }), "2026-12-01", now);
    const then = habitPlanOn({ ...water, goal: 8, pastPlans: past }, "2026-12-05");
    expect(then.goal).toBe(6);
    expect(habitPlanOn(then, now).goal).toBe(8);
    expect(habitPlanOn(then, "2027-05-01").goal).toBe(8);
  });

  test("changed days: past days stay planned", () => {
    const past = habitPlansToSave(water, plan({ weekdays: [0] }), "2026-12-01", now);
    const h = { ...water, weekdays: [0], pastPlans: past };
    expect(habitOnDay(h, "2026-12-08")).toBe(true); // Tue, under the earlier plan
    expect(habitOnDay(h, "2026-12-15")).toBe(false); // Tue, under the new one
  });

  test("nothing changed, or the habit began today: no earlier plan", () => {
    expect(habitPlansToSave(water, plan(), "2026-12-01", now)).toBeNull();
    expect(habitPlansToSave(water, plan({ goal: 8 }), now, now)).toBeNull();
  });

  test("a second change on the same day adds nothing; going back removes the first", () => {
    const once = habitPlansToSave(water, plan({ goal: 8 }), "2026-12-01", now);
    const h = { ...water, goal: 8, pastPlans: once };
    expect(habitPlansToSave(h, plan({ goal: 9 }), "2026-12-01", now)).toEqual(once);
    expect(habitPlansToSave(h, plan(), "2026-12-01", now)).toEqual([]);
  });
});

describe("seven dots of the week", () => {
  const dots = (h: HabitRecord, m: HabitMarkRecord[]) =>
    habitWeekDots(h, now, m, now).map((x) => x.dot);

  test("done, part, nothing and ahead; a day off is nothing, the future is always ahead", () => {
    const h = H("w", "W", { kind: "count", goal: 4, weekdays: [0, 1, 3], startDate: "2026-12-01" });
    const m = [mk("w", "2026-12-07", 4), mk("w", "2026-12-08", 1)];
    expect(dots(h, m)).toEqual(["done", "part", "none", "none", "ahead", "ahead", "ahead"]);
    expect(habitWeekDots(h, now, m, now)[0]!.day).toBe("2026-12-07");
  });

  test("a limit: past days without a record are kept, a day above it is not, today stays open", () => {
    const h = H("q", "Q", { dir: "quit", kind: "count", goal: 2, startDate: "2026-12-01" });
    expect(dots(h, [mk("q", "2026-12-08", 3, true)]).slice(0, 4)).toEqual([
      "done",
      "none",
      "done",
      "none",
    ]);
  });
});

describe("lists", () => {
  test("liveHabits sorts and hides deleted", () => {
    const list = liveHabits([
      H("b", "B", { order: 2 }),
      H("gone", "G", { deletedAt: stamp, order: 0 }),
      H("a", "A", { order: 1 }),
    ]);
    expect(list.map((h) => h.id)).toEqual(["a", "b"]);
    expect(lastHabitOrder(list)).toBe(3);
    expect(lastHabitOrder([])).toBe(1);
  });

  test("nextHabitColor and projectHabits", () => {
    expect(nextHabitColor([])).toBe(SPHERE_COLORS[0]);
    expect(nextHabitColor([H("1", "1", { color: SPHERE_COLORS[0] })])).toBe(SPHERE_COLORS[1]);
    const habits = [
      H("p1", "P1", { projectId: "proj", order: 2 }),
      H("p2", "P2", { projectId: "proj", archived: true, order: 1 }),
      H("x", "X", { projectId: "other" }),
    ];
    expect(projectHabits(habits, "proj").map((h) => h.id)).toEqual(["p1"]);
    expect(projectHabits(habits, "proj", { includeArchived: true }).map((h) => h.id)).toEqual([
      "p2",
      "p1",
    ]);
  });

  test("habitListGroups: active by order, archived newest first, deleted excluded", () => {
    const groups = habitListGroups([
      H("b", "B", { order: 2 }),
      H("old", "Old", { archived: true, endDate: "2026-10-01", order: 1 }),
      H("a", "A", { order: 1 }),
      H("gone", "Gone", { deletedAt: stamp }),
      H("new", "New", { archived: true, endDate: "2026-12-05", order: 5 }),
    ]);
    expect(groups.active.map((h) => h.id)).toEqual(["a", "b"]);
    expect(groups.archived.map((h) => h.id)).toEqual(["new", "old"]);
  });

  test("by part of day: all four parts in the order of Today", () => {
    const sections = groupHabitsByPart([
      H("h1", "Stretch", { dayPart: "morning" }),
      H("h2", "Walk", { dayPart: "evening" }),
      H("h3", "Water", { dayPart: "any" }),
    ]);
    expect(sections.map((s) => [s.key, s.items.length])).toEqual([
      ["morning", 1],
      ["day", 0],
      ["evening", 1],
      ["any", 1],
    ]);
  });

  test("by sphere: a shared habit under each of its spheres, the rest in No sphere", () => {
    const spheres = [
      { id: "s1", title: "Health", color: "#55aa77", order: 1 },
      { id: "s2", title: "Family", color: "#ddaa55", order: 2 },
    ];
    const sections = groupHabitsBySphere(
      [H("h1", "Family breakfast", { sphereIds: ["s1", "s2"] }), H("h2", "Water")],
      spheres,
    );
    expect(sections.map((s) => s.title)).toEqual(["Health", "Family", "No sphere"]);
    expect(sections[0]!.items[0]!.alsoIn).toEqual(["Family"]);
    expect(sections[1]!.items[0]!.alsoIn).toEqual(["Health"]);
    expect(sections[2]!.items[0]!.habit.id).toBe("h2");
  });
});

describe("moving a habit in the list", () => {
  const list = [
    H("a", "A", { dayPart: "morning", order: 1 }),
    H("b", "B", { dayPart: "morning", order: 2 }),
    H("c", "C", { dayPart: "morning", order: 3 }),
    H("d", "D", { dayPart: "evening", order: 7 }),
  ];

  test("inside a part it stands between its neighbours", () => {
    expect(habitMove(list, "a", "morning", 1)).toEqual([{ id: "a", order: 2.5 }]);
    expect(habitMove(list, "c", "morning", 0)).toEqual([{ id: "c", order: 0 }]);
    expect(habitMove(list, "a", "morning", 2)).toEqual([{ id: "a", order: 4 }]);
  });

  test("the same place changes nothing", () => {
    expect(habitMove(list, "b", "morning", 1)).toEqual([]);
    expect(habitMove(list, "gone", "morning", 1)).toEqual([]);
  });

  test("another part of the day, also an empty one", () => {
    expect(habitMove(list, "a", "evening", 1)).toEqual([{ id: "a", order: 8, dayPart: "evening" }]);
    expect(habitMove(list, "a", "day", 0)).toEqual([{ id: "a", order: 1, dayPart: "day" }]);
  });

  test("no room between the neighbours: the part is numbered anew", () => {
    const same = list.map((h) => ({ ...h, order: 1 }));
    expect(habitMove(same, "d", "morning", 1)).toEqual([
      { id: "a", order: 2 },
      { id: "d", order: 3, dayPart: "morning" },
      { id: "b", order: 4 },
      { id: "c", order: 5 },
    ]);
  });
});

describe("archive", () => {
  test("ends today, or on the first day of a habit that has not begun", () => {
    const h = H("a", "A");
    expect(habitArchiveFields(h, true, "2026-11-20", day)).toEqual({
      archived: true,
      endDate: day,
    });
    expect(habitArchiveFields(h, true, "2026-12-20", day).endDate).toBe("2026-12-20");
  });

  test("an archived habit keeps its last day", () => {
    const h = H("a", "A", { archived: true, endDate: "2026-12-01" });
    expect(habitArchiveFields(h, true, "2026-11-01", day).endDate).toBe("2026-12-01");
    const old = H("o", "O", { archived: true, endDate: null, updatedAt: "2026-12-03T10:00:00Z" });
    expect(habitArchiveFields(old, true, null, day).endDate).toBe("2026-12-03");
  });

  test("restored: it is on its days again", () => {
    const h = H("a", "A", { archived: true, endDate: "2026-12-01" });
    const back = habitArchiveFields(h, false, h.startDate, day);
    expect(back).toEqual({ archived: false, endDate: null });
    expect(habitOnDay(h, "2026-12-08")).toBe(false);
    expect(habitOnDay({ ...h, ...back }, "2026-12-08")).toBe(true);
  });

  test("habitArchivedText", () => {
    expect(habitArchivedText(H("a", "A", { archived: true, endDate: "2026-12-05" }))).toBe(
      "Ended 5 Dec",
    );
    expect(habitArchivedText(H("b", "B"))).toBe("Archived");
  });
});

describe("texts of a plan", () => {
  test("days", () => {
    expect(habitDaysText(EVERY)).toBe("Every day");
    expect(habitDaysText([])).toBe("Every day");
    expect(habitDaysText(null)).toBe("Every day");
    expect(habitDaysText([4, 3, 2, 1, 0])).toBe("Weekdays");
    expect(habitDaysText([6, 5])).toBe("Weekends");
    expect(habitDaysText([0, 2, 4])).toBe("Mon, Wed, Fri");
    expect(habitDaysText([6])).toBe("Sundays");
  });

  test("under the days of the form", () => {
    expect(habitDaysCount(EVERY)).toBe("Every day");
    expect(habitDaysCount([0, 1, 2, 3, 4])).toBe("Weekdays");
    expect(habitDaysCount([0, 2, 4])).toBe("3 days a week");
    expect(habitDaysCount([1])).toBe("1 day a week");
  });

  test("goal", () => {
    const goal = (
      kind: HabitRecord["kind"],
      n: number,
      unit = "",
      dir: "build" | "quit" = "build",
    ) => habitGoalText({ kind, dir, goal: n, unit });
    expect(goal("yesno", 1)).toBe("");
    expect(goal("count", 6, "glasses")).toBe("6 glasses");
    expect(goal("count", 1)).toBe("1 time");
    expect(goal("count", 3)).toBe("3 times");
    expect(goal("count", 2, "cups", "quit")).toBe("At most 2 cups");
    expect(goal("time", 15)).toBe("15 min");
  });

  test("in the list and on the page", () => {
    const water = H("w", "Water", { kind: "count", goal: 6, unit: "glasses" });
    expect(habitPlanText(water)).toBe("Every day · 6 glasses");
    expect(habitPageText(water)).toBe("Every day · 6 glasses");
    const walk = H("y", "Walk", { dayPart: "morning" });
    expect(habitPlanText(walk)).toBe("Every day");
    expect(habitPageText(walk)).toBe("Every day · Morning");
  });
});

describe("days of the habit page", () => {
  test("goal, a share of it, nothing, ahead and off", () => {
    const h = H("c", "C", { kind: "count", goal: 4, startDate: "2026-12-01", weekdays: [0, 2, 3] });
    const m = marks([mk("c", "2026-12-07", 1), mk("c", "2026-12-09", 5)]);
    expect(habitCell(h, "2026-12-07", m, now)).toEqual({ state: "part", share: 0.25 });
    expect(habitCell(h, "2026-12-09", m, now)).toEqual({ state: "done", share: 1 });
    expect(habitCell(h, now, m, now)).toEqual({ state: "none", share: 0 });
    expect(habitCell(h, "2026-12-08", m, now).state).toBe("off"); // Tue is not planned
    expect(habitCell(h, "2026-11-30", m, now).state).toBe("off"); // before the start
    expect(habitCell(h, "2026-12-14", m, now).state).toBe("future");
  });

  test("a limit: kept, exceeded, and the used part of it today", () => {
    const h = H("q", "Q", { dir: "quit", kind: "count", goal: 2, startDate: "2026-12-01" });
    const m = marks([mk("q", "2026-12-08", 3, true), mk("q", now, 1)]);
    expect(habitCell(h, "2026-12-07", m, now).state).toBe("done");
    expect(habitCell(h, "2026-12-08", m, now).state).toBe("none");
    expect(habitCell(h, now, m, now)).toEqual({ state: "used", share: 0.5 });
    expect(habitCell(h, now, [], now).state).toBe("none");
  });

  test("many days at once are the same as one by one", () => {
    const h = H("c", "C", { kind: "count", goal: 2, startDate: "2026-12-07" });
    const list = [mk("c", "2026-12-07", 1), mk("c", "2026-12-08", 2)];
    const days = ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-11"];
    const map = habitCellMap(h, days, list, now);
    for (const d of days) expect(map.get(d)).toEqual(habitCell(h, d, list, now));
  });

  test("an archived habit is off after its last day", () => {
    const h = H("a", "A", { startDate: "2026-12-01", archived: true, endDate: "2026-12-05" });
    expect(habitCell(h, "2026-12-05", [], now).state).toBe("none");
    expect(habitCell(h, "2026-12-06", [], now).state).toBe("off");
  });
});

describe("N of M days", () => {
  test("text", () => {
    expect(periodText({ done: 5, total: 7 })).toBe("5 of 7 days");
    expect(periodText({ done: 1, total: 1 })).toBe("1 of 1 day");
  });

  test("M is the planned days up to today; today joins only when its goal is reached", () => {
    const h = H("y", "Y", { startDate: "2026-11-01" });
    const two = [mk("y", "2026-12-07"), mk("y", "2026-12-08")];
    expect(habitWeekPeriod(h, marks(two), now)).toEqual({ done: 2, total: 3 });
    expect(habitWeekPeriod(h, marks([...two, mk("y", now)]), now)).toEqual({ done: 3, total: 4 });
  });

  test("days before the start and days off are not counted", () => {
    const h = H("w", "W", { startDate: "2026-12-09", weekdays: [0, 2, 4, 6] });
    expect(habitWeekPeriod(h, [mk("w", "2026-12-09")], now)).toEqual({ done: 1, total: 1 });
  });

  test("a limit", () => {
    const h = H("q", "Q", { dir: "quit", kind: "count", goal: 1, startDate: "2026-12-01" });
    const m = [mk("q", "2026-12-03", 2, true)];
    expect(habitPeriod(h, "2026-12-01", "2026-12-31", m, now)).toEqual({ done: 8, total: 9 });
  });

  test("beside the month", () => {
    const h = H("y", "Y", { startDate: "2026-11-20", weekdays: [0, 1, 2, 3, 4] });
    expect(habitMonthText(h, "2026-12", [mk("y", "2026-12-01")], now)).toBe("1 of 7 days");
    expect(habitMonthText(h, "2026-10", [], now)).toBe("No planned days");
    const fresh = H("n", "N", { startDate: now });
    expect(habitMonthText(fresh, "2026-12", [], now)).toBe("Starts today");
    expect(habitMonthText(fresh, "2026-12", [mk("n", now)], now)).toBe("1 of 1 day");
  });
});

describe("months", () => {
  test("days of a month", () => {
    expect(monthDays("2027-02")).toHaveLength(28);
    expect(monthDays("2028-02").at(-1)).toBe("2028-02-29");
    expect(monthDays("2026-12")[0]).toBe("2026-12-01");
  });

  test("from the month of the start to the current one", () => {
    const from = (startDate: string) => habitMonths(H("y", "Y", { startDate }), [], now);
    expect(from("2026-10-15")).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(from("2026-12-03")).toEqual(["2026-12"]);
    expect(from("2027-01-05")).toEqual(["2026-12", "2027-01"]);
  });
});

describe("startDate on save (#305)", () => {
  const old = { id: "h1", startDate: null, createdAt: new Date("2026-12-05T10:00:00Z") };
  const list = [mk("h1", "2026-12-03"), mk("h2", "2026-11-01")];

  test("without a start it is the first mark or the day of creation, not today", () => {
    expect(habitStartToSave(old, list, "2026-12-13")).toBe("2026-12-03");
    expect(habitStartToSave(old, [], "2026-12-13")).toBe("2026-12-05");
  });
  test("a known start stays; a new habit starts on the day it is made", () => {
    expect(habitStartToSave({ ...old, startDate: "2026-12-01" }, list, "2026-12-13")).toBe(
      "2026-12-01",
    );
    expect(habitStartToSave(null, list, "2026-12-13")).toBe("2026-12-13");
  });
});

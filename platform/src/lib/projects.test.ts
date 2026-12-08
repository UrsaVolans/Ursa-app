import { describe, expect, test } from "bun:test";
import {
  currentYear,
  deadlineRing,
  formatDeadlineChip,
  lighten,
  liveProjects,
  monthClass,
  mute,
  okCover,
  pastelGradient,
  projectYear,
  yearProgressFrac,
} from "./projects";

describe("проекты: обложка и цвет", () => {
  test("okCover — data URL и covers/", () => {
    expect(okCover("data:image/jpeg;base64,abc+/=")).toBe(true);
    expect(okCover("covers/garden.jpg")).toBe(true);
    expect(okCover("https://x/y.jpg")).toBe(false);
    expect(okCover(null)).toBe(false);
  });

  test("mute / lighten / пастель", () => {
    expect(mute("#8B6CF0", 0.2)).toMatch(/^#[0-9a-f]{6}$/);
    expect(lighten("#8B6CF0", 0.5)).toMatch(/^rgb\(\d+,\d+,\d+\)$/);
    expect(pastelGradient("#8B6CF0")).toContain("radial-gradient");
  });
});

describe("проекты: год и месяцы", () => {
  test("текущий год и year проекта", () => {
    const cy = currentYear(new Date("2026-06-15T12:00:00+03:00"));
    expect(cy).toBe(2026);
    expect(projectYear({ year: null }, cy)).toBe(2026);
    expect(projectYear({ year: 2024 }, cy)).toBe(2024);
  });

  test("прогресс года: прошлое / будущее / сейчас", () => {
    const mid = new Date("2026-07-02T12:00:00+03:00");
    expect(yearProgressFrac(2025, mid)).toBe(1);
    expect(yearProgressFrac(2027, mid)).toBe(0);
    const frac = yearProgressFrac(2026, mid);
    expect(frac).toBeGreaterThan(0.4);
    expect(frac).toBeLessThan(0.7);
  });

  test("класс месяца", () => {
    const mid = new Date("2026-07-02T12:00:00+03:00");
    expect(monthClass(6, 2026, mid)).toBe("cur");
    expect(monthClass(8, 2026, mid)).toBe("fut");
    expect(monthClass(0, 2026, mid)).toBe("");
    expect(monthClass(0, 2027, mid)).toBe("fut");
  });
});

describe("проекты: дедлайн и список", () => {
  test("кольцо дедлайна", () => {
    const r = deadlineRing(
      { deadline: "2026-07-10", createdAt: "2026-07-01T00:00:00.000Z", status: "active" },
      "2026-07-05",
    );
    expect(r).not.toBeNull();
    expect(r!.n).toBe(5);
    expect(r!.late).toBe(false);
    expect(r!.frac).toBeGreaterThan(0);
    expect(r!.label).toMatch(/день|дня|дней/);
  });

  test("просроченный дедлайн", () => {
    const r = deadlineRing(
      { deadline: "2026-07-01", createdAt: "2026-06-01T00:00:00.000Z", status: "active" },
      "2026-07-05",
    );
    expect(r!.late).toBe(true);
    expect(r!.n).toBe(-4);
  });

  test("у завершённого кольца нет", () => {
    expect(
      deadlineRing(
        { deadline: "2026-07-10", createdAt: "2026-07-01T00:00:00.000Z", status: "done" },
        "2026-07-05",
      ),
    ).toBeNull();
  });

  test("подпись чипа дедлайна", () => {
    expect(formatDeadlineChip("2026-12-20")).toBe("20 дек 2026");
  });

  test("liveProjects фильтрует удалённые и сортирует", () => {
    const list = liveProjects([
      {
        id: "b",
        title: "B",
        order: 2,
        deletedAt: null,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        vision: "",
        icon: null,
        cover: null,
        year: 2026,
        deadline: null,
        status: "active",
        nextTaskId: null,
        links: [],
        obsidianNote: "",
        closedAt: null,
        sphereIds: [],
      },
      {
        id: "a",
        title: "A",
        order: 1,
        deletedAt: null,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        vision: "",
        icon: null,
        cover: null,
        year: 2026,
        deadline: null,
        status: "active",
        nextTaskId: null,
        links: [],
        obsidianNote: "",
        closedAt: null,
        sphereIds: [],
      },
      {
        id: "gone",
        title: "Gone",
        order: 0,
        deletedAt: new Date(),
        createdAt: new Date(0),
        updatedAt: new Date(0),
        vision: "",
        icon: null,
        cover: null,
        year: 2026,
        deadline: null,
        status: "active",
        nextTaskId: null,
        links: [],
        obsidianNote: "",
        closedAt: null,
        sphereIds: [],
      },
    ]);
    expect(list.map((p) => p.id)).toEqual(["a", "b"]);
  });
});

import { describe, expect, test } from "bun:test";
import { addDays } from "./dates";
import {
  grownIdeas,
  ideaMonthHeading,
  ideaMonths,
  type IdeaLike,
  ideaProjectText,
  PROJECT_TITLE_MAX,
  quickIdeaDrafts,
  rememberedIdea,
} from "./ideas";

const TODAY = "2026-12-20";
const NOW = new Date("2026-12-20T10:00:00Z");
const idea = (id: string, day: string, over: Partial<IdeaLike> = {}): IdeaLike => ({
  id,
  day,
  text: `Fictitious idea ${id}`,
  grownKind: null,
  grownId: null,
  keptDay: null,
  createdAt: new Date(`${day}T10:00:00Z`),
  updatedAt: new Date(`${day}T10:00:00Z`),
  deletedAt: null,
  ...over,
});
const grown = { grownKind: "task", grownId: "t1" } as const;

describe("the list", () => {
  test("waiting ideas by month, the newest first", () => {
    const list = [
      idea("a", "2026-11-03"),
      idea("b", "2026-12-01"),
      idea("c", "2026-12-19"),
      idea("later", "2026-12-19", { createdAt: new Date("2026-12-19T12:00:00Z") }),
      idea("d", "2025-12-05"),
      idea("grown", "2026-12-02", grown),
      idea("deleted", "2026-12-03", { deletedAt: NOW }),
    ];
    expect(ideaMonths(list).map((m) => [m.month, m.ideas.map((i) => i.id)])).toEqual([
      ["2026-12", ["later", "c", "b"]],
      ["2026-11", ["a"]],
      ["2025-12", ["d"]],
    ]);
    expect(grownIdeas(list).map((i) => i.id)).toEqual(["grown"]);
    expect(ideaMonthHeading("2026-11")).toEqual({ name: "November", year: "2026" });
  });
});

describe("Remember this?", () => {
  const old = ["a", "b", "c", "d", "e"].map((id, i) => idea(id, `2026-0${i + 3}-10`));
  const change = (id: string, over: Partial<IdeaLike>) =>
    old.map((i) => (i.id === id ? { ...i, updatedAt: NOW, ...over } : i));

  test("only an idea older than a month", () => {
    expect(rememberedIdea([idea("new", addDays(TODAY, -29))], TODAY)).toBeNull();
    expect(rememberedIdea([idea("old", addDays(TODAY, -30))], TODAY)?.id).toBe("old");
    expect(rememberedIdea([], TODAY)).toBeNull();
  });

  test("the same one all day, another one on other days", () => {
    const pick = rememberedIdea(old, TODAY)!.id;
    expect(rememberedIdea([...old].reverse(), TODAY)?.id).toBe(pick);
    const days = Array.from({ length: 30 }, (_, i) => addDays(TODAY, i));
    expect(new Set(days.map((d) => rememberedIdea(old, d)!.id)).size).toBe(old.length);
  });

  test("an answer brings no other idea before tomorrow", () => {
    const pick = rememberedIdea(old, TODAY)!.id;
    const answers = [{ keptDay: TODAY }, grown, { deletedAt: NOW }];
    for (const answer of answers) {
      const after = change(pick, answer);
      expect(rememberedIdea(after, TODAY)).toBeNull();
      const next = rememberedIdea(after, addDays(TODAY, 1));
      expect(next).not.toBeNull();
      expect(next!.id).not.toBe(pick);
    }
  });

  test("a change of another idea leaves it in place", () => {
    const pick = rememberedIdea(old, TODAY)!.id;
    for (const { id } of old.filter((i) => i.id !== pick))
      for (const over of [grown, { deletedAt: NOW }])
        expect(rememberedIdea(change(id, over), TODAY)?.id).toBe(pick);
  });

  test("a kept idea comes back after a month", () => {
    const kept = [idea("a", "2026-03-10", { keptDay: TODAY })];
    expect(rememberedIdea(kept, addDays(TODAY, 29))).toBeNull();
    expect(rememberedIdea(kept, addDays(TODAY, 30))?.id).toBe("a");
  });
});

describe("Quick add", () => {
  let n = 0;
  const make = (text: string, splitLines: boolean) =>
    quickIdeaDrafts({ text, splitLines, makeId: () => `i${n++}`, day: TODAY });

  test("one idea keeps its lines", () => {
    expect(make("  Reading corner\nLamp and shelf ", false)).toMatchObject([
      { day: TODAY, text: "Reading corner\nLamp and shelf" },
    ]);
  });

  test("one per line, the first one is saved last", () => {
    expect(make("First\n\n Second \nThird", true).map((d) => d.text)).toEqual([
      "Third",
      "Second",
      "First",
    ]);
  });
});

describe("→ Project", () => {
  test("the first line is the name, the rest the vision", () => {
    expect(ideaProjectText("A zine about lichens\nMacro photos\nA fold-out")).toEqual({
      title: "A zine about lichens",
      vision: "Macro photos\nA fold-out",
    });
    expect(ideaProjectText("One line")).toEqual({ title: "One line", vision: "" });
  });
  test("a long first line is cut after a word, and the vision keeps the whole text", () => {
    const text = `${"word ".repeat(20)}end\nmore`;
    const { title, vision } = ideaProjectText(text);
    expect(title).toBe("word ".repeat(16).trim());
    expect(vision).toBe(text);
    expect(ideaProjectText("a".repeat(90)).title).toHaveLength(PROJECT_TITLE_MAX);
  });
});

import { describe, expect, test } from "bun:test";
import { QUICK_TITLE_MAX, quickNoteDraft, quickTaskDraft, splitQuickText } from "./quick-add";

const TODAY = "2026-12-17";

describe("splitQuickText", () => {
  test("single line becomes the title", () => {
    expect(splitQuickText("  Buy paints  ")).toEqual({ title: "Buy paints", note: "" });
  });

  test("first line is the title, the rest is the note", () => {
    expect(splitQuickText("Call the office\nask about the form\n\nbefore Friday")).toEqual({
      title: "Call the office",
      note: "ask about the form\n\nbefore Friday",
    });
  });

  test("overlong first line keeps the overflow in the note", () => {
    const long = "a".repeat(QUICK_TITLE_MAX) + " tail";
    const { title, note } = splitQuickText(`${long}\nmore`);
    expect(title).toHaveLength(QUICK_TITLE_MAX);
    expect(note).toBe("tail\nmore");
  });
});

describe("quickTaskDraft", () => {
  test("creates an open dateless task outside projects, after the existing dateless ones", () => {
    const draft = quickTaskDraft({
      text: "Buy paints\nwatercolour",
      id: "new1",
      day: TODAY,
      tasks: [
        { id: "a", date: null, dayPart: "any", order: 4, deletedAt: null },
        { id: "b", date: TODAY, dayPart: "any", order: 9, deletedAt: null },
      ],
    });
    expect(draft).toMatchObject({
      id: "new1",
      title: "Buy paints",
      note: "watercolour",
      date: null,
      projectId: null,
      dayPart: "any",
      status: "open",
      nowDay: null,
      order: 5,
    });
    expect(draft.repeat).toBeUndefined();
  });
});

describe("quickNoteDraft", () => {
  test("keeps the whole trimmed text for the given day and time", () => {
    expect(
      quickNoteDraft({ text: " Slept well\nlong walk ", id: "n1", day: TODAY, time: "08:15" }),
    ).toEqual({ id: "n1", day: TODAY, time: "08:15", text: "Slept well\nlong walk" });
  });
});

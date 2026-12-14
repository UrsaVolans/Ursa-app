import { describe, expect, test } from "bun:test";
import { DIARY_HINTS, type DiaryEntry, diaryFeed, diaryYears, randomHint } from "./diary";

const entry = (day: string, extra: Partial<DiaryEntry> = {}): DiaryEntry => ({
  id: day,
  day,
  text: `Выдуманная запись ${day}`,
  fav: false,
  deletedAt: null,
  ...extra,
});

describe("diary: prompt", () => {
  test("always returns one from the list, including boundary indices", () => {
    expect(randomHint(() => 0)).toBe(DIARY_HINTS[0]);
    expect(randomHint(() => 0.9999)).toBe(DIARY_HINTS[DIARY_HINTS.length - 1]);
    expect(randomHint(() => 1)).toBe(DIARY_HINTS[DIARY_HINTS.length - 1]);
    for (let i = 0; i < 50; i++) expect(DIARY_HINTS).toContain(randomHint() as never);
  });
});

describe("diary: feed", () => {
  const now = "2026-12-12";

  test("newest first; empty card for today stays at top", () => {
    const feed = diaryFeed([entry("2026-12-01"), entry("2026-12-10")], 2026, now);
    expect(feed.map((i) => i.day)).toEqual(["2026-12-12", "2026-12-10", "2026-12-01"]);
    expect(feed[0]!.entry).toBeNull();
  });

  test("when today has an entry, no empty card is shown and the entry sits at top", () => {
    const feed = diaryFeed([entry("2026-12-10"), entry(now)], 2026, now);
    expect(feed.map((i) => i.day)).toEqual([now, "2026-12-10"]);
    expect(feed[0]!.entry?.text).toBe(`Выдуманная запись ${now}`);
  });

  test("deleted entries are hidden; deleting today brings back the empty card", () => {
    const at = new Date("2026-12-12T10:00:00.000Z");
    const feed = diaryFeed(
      [entry(now, { deletedAt: at }), entry("2026-12-11", { deletedAt: at })],
      2026,
      now,
    );
    expect(feed).toEqual([{ day: now, entry: null }]);
  });

  test("past year shows only its own entries without today's card", () => {
    const entries = [entry("2025-03-08"), entry("2025-11-20"), entry("2026-01-05")];
    expect(diaryFeed(entries, 2025, now).map((i) => i.day)).toEqual(["2025-11-20", "2025-03-08"]);
    expect(diaryFeed(entries, 2024, now)).toEqual([]);
  });

  test("years containing entries for the year strip", () => {
    const at = new Date();
    expect(
      diaryYears([
        entry("2026-01-05"),
        entry("2024-02-01"),
        entry("2025-03-08", { deletedAt: at }),
      ]),
    ).toEqual([2024, 2026]);
  });
});

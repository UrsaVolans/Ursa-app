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

describe("дневник: подсказка", () => {
  test("всегда одна из списка, в том числе на краях", () => {
    expect(randomHint(() => 0)).toBe(DIARY_HINTS[0]);
    expect(randomHint(() => 0.9999)).toBe(DIARY_HINTS[DIARY_HINTS.length - 1]);
    expect(randomHint(() => 1)).toBe(DIARY_HINTS[DIARY_HINTS.length - 1]);
    for (let i = 0; i < 50; i++) expect(DIARY_HINTS).toContain(randomHint() as never);
  });
});

describe("дневник: лента", () => {
  const now = "2026-12-12";

  test("свежий сверху; сегодняшняя пустая карточка — наверху", () => {
    const feed = diaryFeed([entry("2026-12-01"), entry("2026-12-10")], 2026, now);
    expect(feed.map((i) => i.day)).toEqual(["2026-12-12", "2026-12-10", "2026-12-01"]);
    expect(feed[0]!.entry).toBeNull();
  });

  test("есть запись за сегодня — пустой карточки нет, запись наверху", () => {
    const feed = diaryFeed([entry("2026-12-10"), entry(now)], 2026, now);
    expect(feed.map((i) => i.day)).toEqual([now, "2026-12-10"]);
    expect(feed[0]!.entry?.text).toBe(`Выдуманная запись ${now}`);
  });

  test("удалённая запись не показывается; удалили сегодняшнюю — снова пустая карточка", () => {
    const at = new Date("2026-12-12T10:00:00.000Z");
    const feed = diaryFeed(
      [entry(now, { deletedAt: at }), entry("2026-12-11", { deletedAt: at })],
      2026,
      now,
    );
    expect(feed).toEqual([{ day: now, entry: null }]);
  });

  test("другой год: только его записи, без сегодняшней карточки", () => {
    const entries = [entry("2025-03-08"), entry("2025-11-20"), entry("2026-01-05")];
    expect(diaryFeed(entries, 2025, now).map((i) => i.day)).toEqual(["2025-11-20", "2025-03-08"]);
    expect(diaryFeed(entries, 2024, now)).toEqual([]);
  });

  test("годы с записями — для полосы годов", () => {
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

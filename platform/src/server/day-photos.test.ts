// Server operations for Photo of the day (#467) against Postgres.
// All records use fictitious past dates and test-dp-… IDs and are deleted after the test.
import { afterAll, describe, expect, test } from "bun:test";
import { eq, inArray, like } from "drizzle-orm";
import { appDb } from "~/db/client";
import { diary, photos } from "~/db/schema";
import { getDayPhoto, saveDayPhoto } from "./day-photos";
import { saveRecord } from "./records";

const hasDb = !!process.env.DATABASE_URL;
const DAY_STANDALONE = "1900-02-03";
const DAY_WITH_DIARY = "1900-02-04";
const DAY_WITH_STATE = "1900-02-05";
const PHOTO_A = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/";
const PHOTO_B = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAE=";

describe.skipIf(!hasDb)("day photos in Postgres (#467)", () => {
  const prefix = `test-dp-${Date.now().toString(36)}`;

  afterAll(async () => {
    const db = appDb();
    await db
      .delete(diary)
      .where(inArray(diary.id, [DAY_STANDALONE, DAY_WITH_DIARY, DAY_WITH_STATE]));
    await db.delete(photos).where(like(photos.id, `${prefix}%`));
  });

  test("attaches, replaces (retiring old photo), and removes standalone day photo cleanly", async () => {
    const idA = `${prefix}-a`;
    const idB = `${prefix}-b`;
    const t1 = new Date("2026-12-16T10:00:00.000Z");
    const t2 = new Date("2026-12-16T11:00:00.000Z");
    const t3 = new Date("2026-12-16T12:00:00.000Z");

    const attached = await saveDayPhoto(DAY_STANDALONE, { id: idA, data: PHOTO_A }, t1);
    expect(attached.record?.photoId).toBe(idA);
    expect(attached.record?.deletedAt).toBeNull();
    expect(await getDayPhoto(idA)).toBe(PHOTO_A);

    const replaced = await saveDayPhoto(DAY_STANDALONE, { id: idB, data: PHOTO_B }, t2);
    expect(replaced.record?.photoId).toBe(idB);
    expect(await getDayPhoto(idB)).toBe(PHOTO_B);
    // Previous photo is soft-deleted and no longer served.
    expect(await getDayPhoto(idA)).toBeNull();

    const removed = await saveDayPhoto(DAY_STANDALONE, null, t3);
    expect(removed.record?.photoId).toBeNull();
    // Standalone photo row with no diary text/mood/fav is soft-deleted so no empty diary row stays.
    expect(removed.record?.deletedAt?.getTime()).toBe(t3.getTime());
    expect(await getDayPhoto(idB)).toBeNull();
  });

  test("preserves existing diary text and fav when attaching and removing photo", async () => {
    const idC = `${prefix}-c`;
    const t1 = new Date("2026-12-16T10:00:00.000Z");
    const t2 = new Date("2026-12-16T11:00:00.000Z");
    const t3 = new Date("2026-12-16T12:00:00.000Z");

    await saveRecord(
      "diary",
      { id: DAY_WITH_DIARY, day: DAY_WITH_DIARY, text: "Fictitious memory", fav: true },
      null,
      t1,
    );

    const attached = await saveDayPhoto(DAY_WITH_DIARY, { id: idC, data: PHOTO_A }, t2);
    expect(attached.record?.text).toBe("Fictitious memory");
    expect(attached.record?.fav).toBe(true);
    expect(attached.record?.photoId).toBe(idC);

    const removed = await saveDayPhoto(DAY_WITH_DIARY, null, t3);
    expect(removed.record?.text).toBe("Fictitious memory");
    expect(removed.record?.fav).toBe(true);
    expect(removed.record?.photoId).toBeNull();
    expect(removed.record?.deletedAt).toBeNull();

    const [row] = await appDb().select().from(diary).where(eq(diary.id, DAY_WITH_DIARY));
    expect(row?.deletedAt).toBeNull();
  });

  test("removing the photo keeps the mood and energy of the day (#690)", async () => {
    const day = DAY_WITH_STATE;
    const at = (hour: number) => new Date(Date.UTC(2026, 11, 16, hour));
    await saveRecord("diary", { id: day, day, moodLabel: "Calm", energy: 7 }, null, at(10));
    await saveDayPhoto(day, { id: `${prefix}-d`, data: PHOTO_A }, at(11));

    const removed = await saveDayPhoto(day, null, at(12));
    expect(removed.record).toMatchObject({
      photoId: null,
      moodLabel: "Calm",
      energy: 7,
      deletedAt: null,
    });
  });

  test("a photo on a deleted day does not bring the old mood and energy back (#690)", async () => {
    const day = DAY_WITH_STATE;
    await appDb().update(diary).set({ deletedAt: new Date() }).where(eq(diary.id, day));

    const attached = await saveDayPhoto(day, { id: `${prefix}-e`, data: PHOTO_A });
    expect(attached.record).toMatchObject({ moodLabel: null, energy: null, deletedAt: null });
  });
});

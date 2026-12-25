// Server operations for Photo of the day (#467): persists images in `photos` and links them
// through `diary.photoId` (keyed by calendar day YYYY-MM-DD) so snapshot export/import stays unified.
import { and, eq, isNull } from "drizzle-orm";
import { appDb } from "~/db/client";
import { diary, photos } from "~/db/schema";
import type { Row } from "~/data/collections";
import type { Day } from "~/lib/dates";
import { dayPhotoChange, shouldRetireDiaryRow } from "~/lib/day-photos";

export type DayPhotoSaveResult = { ok: true; record: Row<"diary"> | null };

/** Read a single active photo data URL by ID. */
export async function getDayPhoto(id: string): Promise<string | null> {
  const [photo] = await appDb()
    .select({ data: photos.data })
    .from(photos)
    .where(and(eq(photos.id, id), isNull(photos.deletedAt)))
    .limit(1);
  return photo?.data ?? null;
}

/**
 * Attach, replace, or remove the photo of the day in a single transaction.
 * Preserves existing diary text, mood, and favorite state when the day already has an active row.
 * Retires replaced/removed photo rows and soft-deletes otherwise empty diary rows on removal.
 */
export async function saveDayPhoto(
  day: Day,
  photo: { id: string; data: string } | null,
  now = new Date(),
): Promise<DayPhotoSaveResult> {
  return appDb().transaction(async (tx) => {
    const [current] = await tx.select().from(diary).where(eq(diary.id, day)).for("update");
    const active = current && !current.deletedAt ? current : null;
    const previousPhotoId = current?.photoId ?? null;

    if (photo) {
      await tx.insert(photos).values({
        id: photo.id,
        data: photo.data,
        createdAt: now,
        updatedAt: now,
      });

      const [saved] = await tx
        .insert(diary)
        .values({
          id: day,
          day,
          text: "",
          mood: null,
          fav: false,
          photoId: photo.id,
          createdAt: current?.createdAt ?? now,
          updatedAt: now,
          deletedAt: null,
        })
        .onConflictDoUpdate({
          target: diary.id,
          set: active
            ? { photoId: photo.id, updatedAt: now, deletedAt: null }
            : {
                text: "",
                mood: null,
                moodLabel: null,
                energy: null,
                fav: false,
                photoId: photo.id,
                updatedAt: now,
                deletedAt: null,
              },
        })
        .returning();

      const { retiredPhotoId } = dayPhotoChange(previousPhotoId, photo.id);
      if (retiredPhotoId) {
        await tx
          .update(photos)
          .set({ deletedAt: now, updatedAt: now })
          .where(and(eq(photos.id, retiredPhotoId), isNull(photos.deletedAt)));
      }
      return { ok: true, record: saved! };
    }

    if (!active) {
      return { ok: true, record: current ?? null };
    }

    const retireRow = shouldRetireDiaryRow(active);
    const [saved] = await tx
      .update(diary)
      .set({
        photoId: null,
        updatedAt: now,
        ...(retireRow ? { deletedAt: now } : {}),
      })
      .where(eq(diary.id, day))
      .returning();

    const { retiredPhotoId } = dayPhotoChange(previousPhotoId, null);
    if (retiredPhotoId) {
      await tx
        .update(photos)
        .set({ deletedAt: now, updatedAt: now })
        .where(and(eq(photos.id, retiredPhotoId), isNull(photos.deletedAt)));
    }

    return { ok: true, record: saved! };
  });
}

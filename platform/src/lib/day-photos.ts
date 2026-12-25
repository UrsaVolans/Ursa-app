// Pure helpers for Photo of the day (#467), stored via diary.photoId + photos table.
import type { Day } from "./dates";

export const MAX_DAY_PHOTO_DATA = 160_000;

export type DayPhotoEntry = {
  id: string;
  day: Day;
  text: string;
  mood: number | null;
  moodLabel: string | null;
  energy: number | null;
  fav: boolean;
  photoId: string | null;
  deletedAt: Date | string | null;
};

/** Map of calendar day -> active photoId for all non-deleted entries that have a photo. */
export function dayPhotoMap(
  entries: readonly Pick<DayPhotoEntry, "day" | "photoId" | "deletedAt">[],
): Map<Day, string> {
  const map = new Map<Day, string>();
  for (const entry of entries) {
    if (!entry.deletedAt && entry.photoId) {
      map.set(entry.day, entry.photoId);
    }
  }
  return map;
}

/** Active photoId for a single day, or null if none is attached. */
export function dayPhotoIdOf(
  entries: readonly Pick<DayPhotoEntry, "day" | "photoId" | "deletedAt">[],
  day: Day,
): string | null {
  for (const entry of entries) {
    if (!entry.deletedAt && entry.day === day) return entry.photoId ?? null;
  }
  return null;
}

/** Photo update transition: marks the previous photo for retirement when replaced or cleared. */
export function dayPhotoChange(previousId: string | null, requestedId: string | null) {
  return {
    photoId: requestedId,
    retiredPhotoId: previousId && previousId !== requestedId ? previousId : null,
  };
}

/**
 * Whether removing a day's photo leaves an otherwise empty diary record that should be soft-deleted
 * so standalone daily photos do not leave empty diary rows behind.
 */
export function shouldRetireDiaryRow(
  entry: Pick<DayPhotoEntry, "text" | "mood" | "moodLabel" | "energy" | "fav">,
): boolean {
  return (
    entry.text.trim() === "" &&
    !entry.fav &&
    entry.mood == null &&
    entry.moodLabel == null &&
    entry.energy == null
  );
}

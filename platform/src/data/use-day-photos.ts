// Client hooks for Photo of the day (#467): reads photo IDs from the diary collection,
// fetches compressed image data lazily by immutable photo ID, and saves/removes transactionally.
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { toast } from "~/components/ui/toast";
import type { Row } from "~/data/collections";
import { getDayPhotoFn, saveDayPhotoFn } from "~/data/day-photo-fns";
import { collectionQuery, errorCode, useCloud, useCollection } from "~/data/use-data";
import type { Day } from "~/lib/dates";
import { dayPhotoIdOf, dayPhotoMap } from "~/lib/day-photos";
import { newId } from "~/lib/id";

const LOAD_TIMEOUT_MS = 10_000;

export function dayPhotoQuery(photoId: string) {
  return queryOptions({
    queryKey: ["day-photo", photoId] as const,
    queryFn: ({ signal }) =>
      getDayPhotoFn({
        data: { id: photoId },
        signal: AbortSignal.any([signal, AbortSignal.timeout(LOAD_TIMEOUT_MS)]),
      }),
    staleTime: Infinity,
    retry: false,
  });
}

/** Active day -> photoId map across all calendar days. */
export function useDayPhotoMap(): Map<Day, string> {
  const diaryQ = useCollection("diary");
  return useMemo(() => dayPhotoMap(diaryQ.data ?? []), [diaryQ.data]);
}

/** Active photoId for a single day, or null. */
export function useDayPhotoId(day: Day): string | null {
  const diaryQ = useCollection("diary");
  return useMemo(() => dayPhotoIdOf(diaryQ.data ?? [], day), [diaryQ.data, day]);
}

/** Compressed data URL for a photoId, cached indefinitely by immutable ID. */
export function useDayPhotoSrc(photoId: string | null | undefined): string | null {
  const query = useQuery({
    ...dayPhotoQuery(photoId ?? ""),
    enabled: Boolean(photoId),
  });
  return photoId ? (query.data ?? null) : null;
}

function upsertDiaryRow(rows: Row<"diary">[] | undefined, record: Row<"diary">): Row<"diary">[] {
  const list = rows ?? [];
  return list.some((r) => r.id === record.id)
    ? list.map((r) => (r.id === record.id ? record : r))
    : [...list, record];
}

/** Save or remove the photo of the day and keep diary + photo caches in sync. */
export function useSaveDayPhoto() {
  const qc = useQueryClient();
  const cloud = useCloud(["diary"]);

  const savePhoto = useCallback(
    async (day: Day, data: string | null): Promise<boolean> => {
      if (!cloud.ok) {
        toast(`Cloud is offline (${cloud.reason}) — not saving`);
        return false;
      }
      const photo = data ? { id: newId(), data } : null;
      try {
        const res = await saveDayPhotoFn({ data: { day, photo } });
        if (photo) {
          qc.setQueryData(dayPhotoQuery(photo.id).queryKey, photo.data);
        }
        if (res.record) {
          qc.setQueryData<Row<"diary">[]>(collectionQuery("diary").queryKey, (rows) =>
            upsertDiaryRow(rows, res.record!),
          );
        }
        return true;
      } catch (e) {
        console.error("saveDayPhoto:", e);
        toast(`Could not save photo (code: ${errorCode(e)})`);
        return false;
      }
    },
    [cloud, qc],
  );

  return { savePhoto, cloud };
}

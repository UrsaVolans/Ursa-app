// Screen data layer: reading collections and writing mutations via TanStack Query.
//
// Matches prototype:
// - refetches when returning to the app, throttled to at most once every 15 seconds;
// - server checks updatedAt before saving: if modified on another device, refreshes with
//   the server copy and shows a conflict toast;
// - if cloud fetch fails on load, screens stay read-only with an offline notice.
// Difference (#186): edits appear optimistically before server response; errors roll back with a toast.
import {
  queryOptions,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";
import type { CollName, Draft, Row } from "~/data/collections";
import { listCollection, removeRecordFn, restoreSphereFn, saveRecordFn } from "~/data/server-fns";
import { toast } from "~/components/ui/toast";
import { PendingRows } from "~/lib/pending-rows";

export const RELOAD_MS = 15_000;
const LOAD_TIMEOUT_MS = 10_000;
export const CONFLICT_TEXT =
  "This record was changed on another device — showing the latest copy; retry your edit";

/** Error code for toasts matching prototype: network error, timeout, or server message. */
export function errorCode(e: unknown): string {
  if (e instanceof DOMException && e.name === "TimeoutError") return "timeout";
  if (e instanceof TypeError) return "network";
  if (e && typeof e === "object" && "code" in e && typeof e.code === "string") return e.code;
  if (e instanceof Error) return e.message.slice(0, 80);
  return String(e);
}

export const collectionQuery = <C extends CollName>(coll: C) =>
  queryOptions({
    queryKey: ["coll", coll] as const,
    queryFn: ({ signal }) =>
      listCollection({
        data: { coll },
        signal: AbortSignal.any([signal, AbortSignal.timeout(LOAD_TIMEOUT_MS)]),
      }) as Promise<Row<C>[]>,
    staleTime: RELOAD_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });

/** All collection rows including soft-deleted ones (screens filter as in prototype). */
export function useCollection<C extends CollName>(coll: C) {
  return useQuery(collectionQuery(coll));
}

/** Pull-to-refresh: refetch everything immediately without waiting 15 seconds. */
export function refreshAll(qc: QueryClient) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ["coll"] }),
    qc.invalidateQueries({ queryKey: ["data-summary"] }),
    qc.invalidateQueries({ queryKey: ["task-spheres"] }),
    qc.invalidateQueries({ queryKey: ["day-time"] }),
    qc.invalidateQueries({ queryKey: ["project-time"] }),
    qc.invalidateQueries({ queryKey: ["time-range"] }), // sphere activity minutes (#5)
    qc.invalidateQueries({ queryKey: ["time-first"] }),
    qc.invalidateQueries({ queryKey: ["project-notes"] }),
  ]);
}

/**
 * Whether cloud sync is online: false if initial load failed and left no cached data.
 * If cached data exists and a subsequent refetch fails, cached data stays usable (matches prototype).
 */
export function useCloud(colls: CollName[]) {
  const results = useQueries({ queries: colls.map((c) => collectionQuery(c)) });
  const failed = results.findIndex((r) => r.isError && r.data === undefined);
  if (failed < 0) return { ok: true as const };
  const reason = `could not load "${colls[failed]}" (code: ${errorCode(results[failed]?.error)})`;
  const retry = () => results.forEach((r) => r.isError && void r.refetch());
  return { ok: false as const, reason, retry };
}

/** Per-collection, per-QueryClient rollback state (mutation queue stays shared). */
const pendingByClient = new WeakMap<QueryClient, Map<CollName, PendingRows<{ id: string }>>>();
function pendingOf(qc: QueryClient, coll: CollName) {
  let byColl = pendingByClient.get(qc);
  if (!byColl) pendingByClient.set(qc, (byColl = new Map()));
  let p = byColl.get(coll);
  if (!p) byColl.set(coll, (p = new PendingRows()));
  return p;
}

function upsert<T extends { id: string }>(rows: T[] | undefined, row: T): T[] {
  const list = rows ?? [];
  return list.some((r) => r.id === row.id)
    ? list.map((r) => (r.id === row.id ? row : r))
    : [...list, row];
}

const SERVER_KEYS = ["createdAt", "updatedAt", "deletedAt"] as const;
/** Record without server-managed fields, ready for full-record submission. */
export function draftOf<C extends CollName>(row: Row<C>): Draft<C> {
  const out: Record<string, unknown> = { ...row };
  for (const k of SERVER_KEYS) delete out[k];
  return out as Draft<C>;
}

/** Optimistic writes of one row: show at once, take the server's answer, roll back on an error. */
function useRowWrites<C extends CollName>(coll: C) {
  const qc = useQueryClient();
  const key = collectionQuery(coll).queryKey;
  const cloud = useCloud([coll]);

  const rows = () => qc.getQueryData<Row<C>[]>(key) ?? [];
  const known = (id: string) => rows().find((r) => r.id === id)?.updatedAt ?? null;

  const pending = pendingOf(qc, coll) as PendingRows<Row<C>>;

  // On error, roll back only this record rather than the whole list (#325).
  const rollback = (id: string) =>
    qc.setQueryData<Row<C>[]>(key, (list) => PendingRows.restore(list, id, pending.fallback(id)));
  const optimistic = async (row: Row<C>) => {
    await qc.cancelQueries({ queryKey: key });
    pending.begin(
      row.id,
      rows().find((r) => r.id === row.id),
    );
    qc.setQueryData<Row<C>[]>(key, (list) => upsert(list, row));
  };
  const settle = (res: Awaited<ReturnType<typeof saveRecordFn>>, id: string) => {
    if (res.ok) {
      pending.confirm(id, res.record as Row<C>);
      qc.setQueryData<Row<C>[]>(key, (list) => upsert(list, res.record as Row<C>));
    } else if (res.code === "conflict") {
      pending.confirm(id, res.record as Row<C>);
      qc.setQueryData<Row<C>[]>(key, (list) => upsert(list, res.record as Row<C>));
      toast(CONFLICT_TEXT);
    } else {
      rollback(id);
      toast(`Could not save: record (code: ${res.code})`);
    }
  };
  const fail = (e: unknown, id: string) => {
    rollback(id);
    console.error(e);
    toast(`Could not save: record (code: ${errorCode(e)})`);
  };

  const canWrite = useCallback(() => {
    if (cloud.ok) return true;
    toast(`Cloud is offline (${cloud.reason}) — not saving`);
    return false;
  }, [cloud]);

  return { rows, known, pending, optimistic, settle, fail, canWrite, cloud };
}

/**
 * Collection writes: save(patch) and remove(id).
 * A patch contains updated fields plus `id`; remaining fields come from the cached row.
 * Writes for the same record ID execute sequentially on the server.
 */
export function useRecords<C extends CollName>(coll: C) {
  const { rows, known, pending, optimistic, settle, fail, canWrite, cloud } = useRowWrites(coll);

  const saveM = useMutation({
    // Read knownUpdatedAt at dispatch time so chained edits use the prior server-confirmed timestamp.
    mutationFn: (row: Row<C>) =>
      saveRecordFn({ data: { coll, record: draftOf(row), knownUpdatedAt: known(row.id) } }),
    onMutate: (row) => optimistic(row),
    onSuccess: (res, row) => settle(res, row.id),
    onError: (e, row) => fail(e, row.id),
    onSettled: (_res, _e, row) => pending.end(row.id),
    scope: { id: `save:${coll}` },
  });

  const removeM = useMutation({
    mutationFn: (row: Row<C>) =>
      removeRecordFn({ data: { coll, id: row.id, knownUpdatedAt: known(row.id) } }),
    onMutate: (row) => optimistic({ ...row, deletedAt: new Date() }),
    onSuccess: (res, row) => settle(res, row.id),
    onError: (e, row) => fail(e, row.id),
    onSettled: (_res, _e, row) => pending.end(row.id),
    scope: { id: `save:${coll}` },
  });

  const fullRow = (patch: Partial<Draft<C>> & { id: string }) => {
    const current = rows().find((r) => r.id === patch.id);
    // New record: has no updatedAt yet — pass epoch so server replaces it with now.
    const base =
      current ?? ({ createdAt: new Date(0), updatedAt: new Date(0), deletedAt: null } as Row<C>);
    return { ...base, ...patch } as Row<C>;
  };

  const save = (patch: Partial<Draft<C>> & { id: string }) => {
    if (canWrite()) saveM.mutate(fullRow(patch));
  };

  /** Same as save, resolving to true once the server has the record (for records that refer to it). */
  const saveAsync = async (patch: Partial<Draft<C>> & { id: string }): Promise<boolean> => {
    if (!canWrite()) return false;
    try {
      return (await saveM.mutateAsync(fullRow(patch))).ok;
    } catch {
      return false; // Rolled back with a toast in onError
    }
  };

  const remove = (id: string) => {
    if (!canWrite()) return;
    const current = rows().find((r) => r.id === id);
    if (current) removeM.mutate(current);
  };

  return { save, saveAsync, remove, cloud };
}

/** Undo of a sphere's removal: the sphere returns with its projects, habits and place in the list. */
export function useRestoreSphere() {
  const { rows, known, pending, optimistic, settle, fail, canWrite } = useRowWrites("spheres");
  const restoreM = useMutation({
    mutationFn: (row: Row<"spheres">) =>
      restoreSphereFn({ data: { id: row.id, knownUpdatedAt: known(row.id) } }),
    onMutate: (row) => optimistic({ ...row, deletedAt: null }),
    onSuccess: (res, row) => settle(res, row.id),
    onError: (e, row) => fail(e, row.id),
    onSettled: (_res, _e, row) => pending.end(row.id),
    scope: { id: "save:spheres" },
  });
  return (id: string) => {
    if (!canWrite()) return;
    const current = rows().find((r) => r.id === id);
    if (current) restoreM.mutate(current);
  };
}

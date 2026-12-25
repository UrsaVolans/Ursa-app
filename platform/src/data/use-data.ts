// Screen data layer: reading collections and writing mutations via TanStack Query.
//
// - refetches when returning to the app, throttled to at most once every 15 seconds;
// - server checks updatedAt before saving: if modified on another device, refreshes with
//   the server copy and shows a conflict toast;
// - if cloud fetch fails, screens stay read-only with an offline notice;
// - edits appear optimistically before server response; errors roll back with a retry toast
//   (or silently let a sheet show its inline failed-save strip).
import {
  queryOptions,
  notifyManager,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import type { CollName, Draft, Row } from "~/data/collections";
import { listCollection, removeRecordFn, restoreSphereFn, saveRecordFn } from "~/data/server-fns";
import { toast } from "~/components/ui/toast";
import { PendingRows } from "~/lib/pending-rows";

export const RELOAD_MS = 15_000;
const LOAD_TIMEOUT_MS = 10_000;
export const RETRY_TOAST_MS = 6_000;
export const CONFLICT_TEXT = "Changed on another device. The newer version is shown.";
export const OFFLINE_TEXT = "No connection. Changes will not be saved.";
export const SAVE_FAILED_TEXT = "Not saved. Tap Save to try again.";

/** Short error code for console logs and tests; never shown on screen. */
export function errorCode(e: unknown): string {
  if (e instanceof DOMException && e.name === "TimeoutError") return "timeout";
  if (e instanceof TypeError) return "network";
  if (e && typeof e === "object" && "code" in e && typeof e.code === "string") return e.code;
  if (e instanceof Error) return e.message.slice(0, 80);
  return String(e);
}

export type WriteOpts = {
  /** Human name for the "Not saved: <name>" toast on a screen */
  label?: string;
  /** Suppress the screen toast when a sheet displays its own failed-save strip */
  silent?: boolean;
};

/** Toast for a failed screen action: stays 6 s with Try again. */
export function toastNotSaved(label?: string, retry?: () => void) {
  toast(
    label ? `Not saved: ${label}` : "Not saved",
    retry
      ? { action: { label: "Try again", run: retry }, ms: RETRY_TOAST_MS }
      : { ms: RETRY_TOAST_MS },
  );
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
    // A screen that mounts must not restart a failed request: the error state would turn back into
    // loading and mount again, without end. "Try again" and the route loaders retry.
    retryOnMount: false,
  });

/**
 * For the loaders of the list screens: the server waits for the records, the browser does not, so
 * the screen opens at once and shows its own loading state.
 */
export function waitOnServer(work: Promise<unknown>) {
  if (typeof window === "undefined") return work;
  void work;
}

/** All collection rows including soft-deleted ones (screens filter as in prototype). */
export function useCollection<C extends CollName>(coll: C) {
  return useQuery(collectionQuery(coll));
}

/** Pull-to-refresh: refetch everything immediately without waiting 15 seconds. */
export function refreshAll(qc: QueryClient) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ["coll"] }),
    qc.invalidateQueries({ queryKey: ["data-summary"] }),
    qc.invalidateQueries({ queryKey: ["agent-connections"] }),
    qc.invalidateQueries({ queryKey: ["task-spheres"] }),
    qc.invalidateQueries({ queryKey: ["day-time"] }),
    qc.invalidateQueries({ queryKey: ["project-time"] }),
    qc.invalidateQueries({ queryKey: ["time-range"] }), // sphere activity minutes (#5)
    qc.invalidateQueries({ queryKey: ["time-first"] }),
    qc.invalidateQueries({ queryKey: ["project-notes"] }),
  ]);
}

export type CloudState =
  | { ok: true; state: "ok" | "loading"; retry: () => void }
  | { ok: false; state: "offline" | "empty-error"; reason: string; retry: () => void };

/**
 * Cloud sync state for a screen's collections:
 * - "empty-error": first load failed with nothing cached;
 * - "offline": last request failed while cached records are still shown (read-only);
 * - "loading": initial fetch in flight;
 * - "ok": online and ready.
 */
export function useCloud(colls: CollName[]): CloudState {
  const results = useQueries({ queries: colls.map((c) => collectionQuery(c)) });
  const retry = () =>
    results.forEach((r) => {
      if (r.isError || r.data === undefined) void r.refetch();
    });
  // Stays "empty-error" while retrying, until the records arrive
  const missing = results.findIndex((r) => r.data === undefined && r.errorUpdateCount > 0);
  if (missing >= 0) {
    return {
      ok: false,
      state: "empty-error",
      reason: `could not load "${colls[missing]}" (${errorCode(results[missing]?.error)})`,
      retry,
    };
  }
  const failed = results.findIndex((r) => r.isError);
  if (failed >= 0) {
    return {
      ok: false,
      state: "offline",
      reason: `could not load "${colls[failed]}" (${errorCode(results[failed]?.error)})`,
      retry,
    };
  }
  const loading = results.some((r) => r.isPending);
  return { ok: true, state: loading ? "loading" : "ok", retry };
}

/** True while the last request for any records failed: what is shown can be read, not changed. */
export function useOffline(): boolean {
  const qc = useQueryClient();
  const subscribe = useCallback(
    (listener: () => void) => qc.getQueryCache().subscribe(notifyManager.batchCalls(listener)),
    [qc],
  );
  const read = () =>
    qc
      .getQueryCache()
      .findAll({ queryKey: ["coll"] })
      .some(
        (q) =>
          q.state.status === "error" ||
          (q.state.data === undefined && q.state.errorUpdateCount > 0),
      );
  return useSyncExternalStore(subscribe, read, () => false);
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

function rowLabel(row: { id: string }, opts?: WriteOpts): string | undefined {
  if (opts?.label) return opts.label;
  if ("title" in row && typeof row.title === "string" && row.title.trim()) return row.title.trim();
  return undefined;
}

type WriteCall<R> = { row: R; opts?: WriteOpts; retry?: () => void };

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
  const settle = (res: Awaited<ReturnType<typeof saveRecordFn>>, call: WriteCall<Row<C>>) => {
    const { row, opts, retry } = call;
    if (res.ok) {
      pending.confirm(row.id, res.record as Row<C>);
      qc.setQueryData<Row<C>[]>(key, (list) => upsert(list, res.record as Row<C>));
    } else if (res.code === "conflict") {
      pending.confirm(row.id, res.record as Row<C>);
      qc.setQueryData<Row<C>[]>(key, (list) => upsert(list, res.record as Row<C>));
      toast(CONFLICT_TEXT);
    } else {
      rollback(row.id);
      if (!opts?.silent) toastNotSaved(rowLabel(row, opts), retry);
    }
  };
  const fail = (e: unknown, call: WriteCall<Row<C>>) => {
    const { row, opts, retry } = call;
    rollback(row.id);
    console.error(e);
    if (!opts?.silent) toastNotSaved(rowLabel(row, opts), retry);
  };

  const canWrite = useCallback(
    (silent?: boolean) => {
      if (cloud.ok) return true;
      if (!silent) toast(OFFLINE_TEXT);
      return false;
    },
    [cloud],
  );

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
    mutationFn: ({ row }: WriteCall<Row<C>>) =>
      saveRecordFn({ data: { coll, record: draftOf(row), knownUpdatedAt: known(row.id) } }),
    onMutate: ({ row }) => optimistic(row),
    onSuccess: (res, call) => settle(res, call),
    onError: (e, call) => fail(e, call),
    onSettled: (_res, _e, { row }) => pending.end(row.id),
    scope: { id: `save:${coll}` },
  });

  const removeM = useMutation({
    mutationFn: ({ row }: WriteCall<Row<C>>) =>
      removeRecordFn({ data: { coll, id: row.id, knownUpdatedAt: known(row.id) } }),
    onMutate: ({ row }) => optimistic({ ...row, deletedAt: new Date() }),
    onSuccess: (res, call) => settle(res, call),
    onError: (e, call) => fail(e, call),
    onSettled: (_res, _e, { row }) => pending.end(row.id),
    scope: { id: `save:${coll}` },
  });

  const fullRow = (patch: Partial<Draft<C>> & { id: string }) => {
    const current = rows().find((r) => r.id === patch.id);
    // New record: has no updatedAt yet — pass epoch so server replaces it with now.
    const base =
      current ?? ({ createdAt: new Date(0), updatedAt: new Date(0), deletedAt: null } as Row<C>);
    return { ...base, ...patch } as Row<C>;
  };

  const save = (patch: Partial<Draft<C>> & { id: string }, opts?: WriteOpts) => {
    if (!canWrite(opts?.silent)) return;
    const retry = () => save(patch, opts);
    saveM.mutate({ row: fullRow(patch), opts, retry });
  };

  /** Same as save, resolving to true once the server has the record (for records that refer to it). */
  const saveAsync = async (
    patch: Partial<Draft<C>> & { id: string },
    opts?: WriteOpts,
  ): Promise<boolean> => {
    if (!canWrite(opts?.silent)) return false;
    try {
      const retry = () => save(patch, opts);
      return (await saveM.mutateAsync({ row: fullRow(patch), opts, retry })).ok;
    } catch {
      return false; // Rolled back in onError
    }
  };

  const remove = (id: string, opts?: WriteOpts) => {
    if (!canWrite(opts?.silent)) return;
    const current = rows().find((r) => r.id === id);
    if (current) removeM.mutate({ row: current, opts, retry: () => remove(id, opts) });
  };

  return { save, saveAsync, remove, cloud };
}

/** Undo of a sphere's removal: the sphere returns with its projects, habits and place in the list. */
export function useRestoreSphere() {
  const { rows, known, pending, optimistic, settle, fail, canWrite } = useRowWrites("spheres");
  const restoreM = useMutation({
    mutationFn: ({ row }: WriteCall<Row<"spheres">>) =>
      restoreSphereFn({ data: { id: row.id, knownUpdatedAt: known(row.id) } }),
    onMutate: ({ row }) => optimistic({ ...row, deletedAt: null }),
    onSuccess: (res, call) => settle(res, call),
    onError: (e, call) => fail(e, call),
    onSettled: (_res, _e, { row }) => pending.end(row.id),
    scope: { id: "save:spheres" },
  });
  const restore = (id: string) => {
    if (!canWrite()) return;
    const current = rows().find((r) => r.id === id);
    if (current) restoreM.mutate({ row: current, retry: () => restore(id) });
  };
  return restore;
}

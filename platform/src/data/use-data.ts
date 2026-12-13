// Слой данных на экране: чтение коллекций и запись через TanStack Query.
//
// Как в прототипе (app/js/store.js, boot.js, autoshift.js):
// - перечитываем, когда возвращаешься в приложение, но не чаще раза в 15 секунд;
// - перед записью сервер сверяет «изменено»: если запись уже поменяли на другом
//   устройстве — показываем свежую и тост «повтори правку»;
// - облако не ответило при загрузке — смотреть можно, менять нельзя (плашка).
// Отличие (по задаче #186): правка видна сразу, до ответа сервера; ошибка — откат и тост.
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
import { listCollection, removeRecordFn, saveRecordFn } from "~/data/server-fns";
import { toast } from "~/components/ui/toast";
import { PendingRows } from "~/lib/pending-rows";

export const RELOAD_MS = 15_000;
const LOAD_TIMEOUT_MS = 10_000;
export const CONFLICT_TEXT =
  "Эту запись уже поменяли на другом устройстве — показываю свежую, повтори правку";

/** Код ошибки для тоста, как в прототипе: сеть, тайм-аут или сообщение сервера. */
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

/** Все записи коллекции, включая помеченные «удалено» (как в прототипе — фильтрует экран). */
export function useCollection<C extends CollName>(coll: C) {
  return useQuery(collectionQuery(coll));
}

/** «Потянуть вниз»: перечитать всё сейчас, не дожидаясь 15 секунд. */
export function refreshAll(qc: QueryClient) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ["coll"] }),
    qc.invalidateQueries({ queryKey: ["data-summary"] }),
    qc.invalidateQueries({ queryKey: ["planned-days"] }),
    qc.invalidateQueries({ queryKey: ["task-spheres"] }),
    qc.invalidateQueries({ queryKey: ["project-spheres"] }),
    qc.invalidateQueries({ queryKey: ["day-time"] }),
    qc.invalidateQueries({ queryKey: ["project-time"] }),
    qc.invalidateQueries({ queryKey: ["time-range"] }), // минуты активности сферы (#5)
    qc.invalidateQueries({ queryKey: ["project-notes"] }),
  ]);
}

/**
 * Облако на связи? Нет — если коллекция так и не загрузилась.
 * Если загрузилась, а потом перечитать не вышло — данные на экране остаются, как в прототипе.
 */
export function useCloud(colls: CollName[]) {
  const results = useQueries({ queries: colls.map((c) => collectionQuery(c)) });
  const failed = results.findIndex((r) => r.isError && r.data === undefined);
  if (failed < 0) return { ok: true as const };
  const reason = `не прочиталось «${colls[failed]}» (код: ${errorCode(results[failed]?.error)})`;
  return { ok: false as const, reason };
}

/** Что вернуть при ошибке — своё на каждую коллекцию и QueryClient (очередь правок общая). */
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
/** Запись без полей, которые ставит сервер, — чтобы сохранить её целиком. */
export function draftOf<C extends CollName>(row: Row<C>): Draft<C> {
  const out: Record<string, unknown> = { ...row };
  for (const k of SERVER_KEYS) delete out[k];
  return out as Draft<C>;
}

/**
 * Запись в коллекцию: save(правка) и remove(id).
 * Правка — часть полей записи с её id; остальное берётся из того, что уже на экране.
 * Записи одного номера уходят на сервер строго по очереди.
 */
export function useRecords<C extends CollName>(coll: C) {
  const qc = useQueryClient();
  const key = collectionQuery(coll).queryKey;
  const cloud = useCloud([coll]);

  const rows = () => qc.getQueryData<Row<C>[]>(key) ?? [];
  const known = (id: string) => rows().find((r) => r.id === id)?.updatedAt ?? null;

  const pending = pendingOf(qc, coll) as PendingRows<Row<C>>;

  // Ошибка — откатываем только свою запись, а не весь список (#325).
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
      toast(`Не получилось сохранить: запись (код: ${res.code})`);
    }
  };
  const fail = (e: unknown, id: string) => {
    rollback(id);
    console.error(e);
    toast(`Не получилось сохранить: запись (код: ${errorCode(e)})`);
  };

  const saveM = useMutation({
    // known читаем в момент отправки: предыдущая правка той же записи уже вернула свежее «изменено».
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

  const canWrite = useCallback(() => {
    if (cloud.ok) return true;
    toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
    return false;
  }, [cloud]);

  const save = (patch: Partial<Draft<C>> & { id: string }) => {
    if (!canWrite()) return;
    const current = rows().find((r) => r.id === patch.id);
    // Новая запись: «изменено» пока нет — ставим самое раннее время, сервер поставит настоящее.
    const base =
      current ?? ({ createdAt: new Date(0), updatedAt: new Date(0), deletedAt: null } as Row<C>);
    saveM.mutate({ ...base, ...patch } as Row<C>);
  };

  const remove = (id: string) => {
    if (!canWrite()) return;
    const current = rows().find((r) => r.id === id);
    if (current) removeM.mutate(current);
  };

  return { save, remove, cloud };
}

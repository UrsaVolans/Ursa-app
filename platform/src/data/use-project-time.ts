// Время по делам проектов: карточки в списке и экран проекта.
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { listProjectTimeMinutes } from "~/data/today-data";
import { RELOAD_MS } from "~/data/use-data";

const LOAD_TIMEOUT_MS = 10_000;

/** Минуты по id дела: одного проекта или, без projectId, всех проектов сразу. */
export function useProjectMinutes(projectId?: string): ReadonlyMap<string, number> {
  const { data } = useQuery({
    queryKey: ["project-time", projectId ?? null] as const,
    queryFn: ({ signal }) =>
      listProjectTimeMinutes({
        data: { projectId },
        signal: AbortSignal.any([signal, AbortSignal.timeout(LOAD_TIMEOUT_MS)]),
      }),
    staleTime: RELOAD_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });
  return useMemo(() => new Map((data ?? []).map((e) => [e.taskId, e.minutes])), [data]);
}

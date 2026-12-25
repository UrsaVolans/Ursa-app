// Project task minutes: shown on project list cards and the project screen.
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { listProjectDayMinutes, listProjectTimeMinutes } from "~/data/today-data";
import { RELOAD_MS } from "~/data/use-data";

const LOAD_TIMEOUT_MS = 10_000;

/** Minutes indexed by task ID: for a single project or, without projectId, across all projects. */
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

/** Minutes of one project's tasks by day, for its history. The key starts with "project-time", so
 * everything that refreshes the totals refreshes the days too. */
export function useProjectDayMinutes(projectId: string) {
  return useQuery({
    queryKey: ["project-time", projectId, "days"] as const,
    queryFn: ({ signal }) =>
      listProjectDayMinutes({
        data: { projectId },
        signal: AbortSignal.any([signal, AbortSignal.timeout(LOAD_TIMEOUT_MS)]),
      }),
    staleTime: RELOAD_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });
}

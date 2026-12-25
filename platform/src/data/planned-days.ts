// Days with a plan dot, for the day strip and the month calendar. Rules: lib/day-plan.ts.
import { useMemo } from "react";
import { useCollection } from "~/data/use-data";
import type { Day } from "~/lib/dates";
import { planDays } from "~/lib/day-plan";

export function usePlanDays(today: Day): Set<Day> {
  const tasks = useCollection("tasks").data;
  const projects = useCollection("projects").data;
  return useMemo(() => planDays(tasks ?? [], projects ?? [], today), [tasks, projects, today]);
}

// Autoshift when opening on a new day (#195). Client-side, matching prototype
import { useEffect, useRef } from "react";
import { toast } from "~/components/ui/toast";
import { autoshiftToast, planAutoshift } from "~/lib/autoshift";
import { today } from "~/lib/dates";
import type { BoardProject } from "~/lib/today-board";
import { useCloud, useCollection, useRecords } from "./use-data";

/** One pass per Ursa "today" for the lifetime of the tab — matches carriedFor in prototype. */
let carriedFor: string | null = null;

/**
 * When collections are online, shifts overdue open tasks forward.
 * Runs on client load (and when returning to the tab once TanStack Query refetches),
 * not via a server cron — matching prototype and docs/tech-spec.md.
 */
export function useAutoshift() {
  const tasksQ = useCollection("tasks");
  const projectsQ = useCollection("projects");
  const cloud = useCloud(["tasks", "projects"]);
  const { save } = useRecords("tasks");
  const running = useRef(false);

  useEffect(() => {
    if (!cloud.ok || !tasksQ.data || !projectsQ.data || running.current) return;
    const day = today();
    if (carriedFor === day) return;

    const projects = new Map<string, BoardProject>(
      projectsQ.data.map((p) => [
        p.id,
        { id: p.id, title: p.title, status: p.status, deletedAt: p.deletedAt },
      ]),
    );
    const patches = planAutoshift(tasksQ.data, projects, day);
    carriedFor = day;
    if (!patches.length) return;

    running.current = true;
    for (const p of patches) {
      save({
        id: p.id,
        date: p.date,
        firstPlannedDate: p.firstPlannedDate,
        carriedCount: p.carriedCount,
        nowDay: p.nowDay,
        dayPart: p.dayPart as "morning" | "day" | "evening" | "any",
        time: p.time,
      });
    }
    const text = autoshiftToast(patches);
    if (text) toast(text);
    running.current = false;
  }, [cloud.ok, tasksQ.data, projectsQ.data, save]);
}

/** Reset tracked autoshift day: used by tests and project reopening (setProjStatus). */
export function resetAutoshiftForTests() {
  carriedFor = null;
}

/** Re-run autoshift for today after unfreezing or reopening a project. */
export function requestAutoshiftAgain() {
  carriedFor = null;
}

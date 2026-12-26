// Everything the search looks through, out of the records the application already keeps.
// Matching and order: lib/search.ts.
import { useMemo } from "react";
import { useCollection } from "~/data/use-data";
import { dayOf } from "~/lib/dates";
import { isEndedStatus } from "~/lib/projects";
import { splitQuickText } from "~/lib/quick-add";
import { SEARCH_KINDS, type SearchEntry } from "~/lib/search";

export const SEARCH_COLLS = SEARCH_KINDS;

export function useSearchEntries(): SearchEntry[] {
  const tasks = useCollection("tasks").data;
  const habits = useCollection("habits").data;
  const projects = useCollection("projects").data;
  const ideas = useCollection("ideas").data;
  const projectNotes = useCollection("projectNotes").data;
  const dayLogs = useCollection("dayLogs").data;

  return useMemo(() => {
    const live = <T extends { deletedAt: Date | null }>(rows: T[] | undefined) =>
      (rows ?? []).filter((r) => !r.deletedAt);
    const shown = live(projects);
    const known = new Set(shown.map((p) => p.id));
    return [
      ...live(tasks)
        .filter((t) => t.status !== "cancelled")
        .map((t) => ({
          kind: "tasks" as const,
          id: t.id,
          title: t.title,
          text: t.note,
          past: t.status === "done",
          day: t.date ?? dayOf(t.createdAt),
        })),
      ...live(habits).map((h) => ({
        kind: "habits" as const,
        id: h.id,
        title: h.title,
        text: "",
        past: h.archived,
        day: null,
      })),
      ...shown.map((p) => ({
        kind: "projects" as const,
        id: p.id,
        title: p.title,
        text: p.vision,
        past: isEndedStatus(p.status),
        day: dayOf(p.createdAt),
      })),
      ...live(ideas).map((i) => {
        const { title, note } = splitQuickText(i.text);
        return {
          kind: "ideas" as const,
          id: i.id,
          title,
          text: note,
          past: !!i.grownId,
          day: i.day,
        };
      }),
      ...live(projectNotes)
        .filter((n) => known.has(n.projectId))
        .map((n) => ({
          kind: "projectNotes" as const,
          id: n.id,
          title: "",
          text: n.text,
          past: false,
          day: n.date,
        })),
      ...live(dayLogs).map((l) => ({
        kind: "dayLogs" as const,
        id: l.id,
        title: "",
        text: l.text,
        past: false,
        day: l.day,
      })),
    ];
  }, [tasks, habits, projects, ideas, projectNotes, dayLogs]);
}

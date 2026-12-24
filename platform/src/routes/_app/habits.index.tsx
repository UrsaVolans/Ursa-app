// All habits (#657): opened from Menu; Back returns to the screen that opened it.
// Target: docs/design-reference.md, "All habits".
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { startTransition, useEffect, useMemo, useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { type HabitIdea, HabitList } from "~/components/habits/habit-list";
import { useHabitActions } from "~/components/habits/habit-menu";
import { Icon } from "~/components/icons/icon";
import { SecondaryScroll, SecondarySky } from "~/components/shell/secondary-sky";
import { useGoBack } from "~/components/shell/use-go-back";
import { HabitSheet, type HabitSheetTarget } from "~/components/today/habit-sheet";
import { Round } from "~/components/ui/button";
import { Segmented } from "~/components/ui/segmented";
import { collectionQuery, useCollection, useRecords } from "~/data/use-data";
import { today } from "~/lib/dates";
import type { HabitListGroupMode } from "~/lib/habits";

export const Route = createFileRoute("/_app/habits/")({
  staticData: { view: "habits" },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.prefetchQuery(collectionQuery("habits")),
      context.queryClient.prefetchQuery(collectionQuery("habitMarks")),
      context.queryClient.prefetchQuery(collectionQuery("projects")),
      context.queryClient.prefetchQuery(collectionQuery("spheres")),
    ]),
  component: Habits,
});

const GROUP_KEY = "ursa.habits-group";

function readGroup(): HabitListGroupMode {
  try {
    return localStorage.getItem(GROUP_KEY) === "spheres" ? "spheres" : "part";
  } catch {
    return "part";
  }
}

function Habits() {
  const habitsQ = useCollection("habits");
  const marksQ = useCollection("habitMarks");
  const { data: spheres } = useCollection("spheres");
  const { save, cloud } = useRecords("habits");
  const { restore } = useHabitActions();
  const [sheet, setSheet] = useState<HabitSheetTarget>(null);
  const [mode, setMode] = useState<HabitListGroupMode>("part");
  const navigate = useNavigate();
  const goBack = useGoBack("/menu");
  const marks = useMemo(() => new Map((marksQ.data ?? []).map((m) => [m.id, m])), [marksQ.data]);
  const habits = habitsQ.data ?? [];

  useEffect(() => {
    startTransition(() => setMode(readGroup()));
  }, []);
  const changeMode = (next: HabitListGroupMode) => {
    setMode(next);
    try {
      localStorage.setItem(GROUP_KEY, next);
    } catch {
      // Private browsing: the choice lives until the screen is closed
    }
  };

  const create = (idea?: HabitIdea) => setSheet({ mode: "new", day: today(), idea });

  return (
    <section aria-label="All habits" data-sec-page="habits">
      <SecondarySky />
      <div data-slot="sec-head">
        <Round aria-label="Back" onClick={goBack}>
          <Icon name="back" size={20} stroke={1.9} />
        </Round>
        <Round aria-label="New habit" onClick={() => create()}>
          <Icon name="plus" size={20} stroke={1.9} />
        </Round>
      </div>
      <div data-slot="habits-bar">
        <h1>All habits</h1>
        {habits.some((h) => !h.deletedAt && !h.archived) ? (
          <Segmented
            label="Habit grouping"
            options={[
              { value: "part", label: "Part of day" },
              { value: "spheres", label: "Spheres" },
            ]}
            value={mode}
            onChange={changeMode}
          />
        ) : null}
      </div>
      <div data-slot="sec-panel">
        <SecondaryScroll>
          <CloudNotice colls={["habits", "habitMarks", "spheres"]} />
          {habitsQ.data ? (
            <HabitList
              habits={habits}
              marks={marks}
              spheres={spheres ?? []}
              mode={mode}
              canMove={cloud.ok}
              onOpen={(h) =>
                void navigate({ to: "/habits/$habitId", params: { habitId: h.id } })
              }
              onEdit={(h) => setSheet({ mode: "edit", habitId: h.id, day: today() })}
              onNew={create}
              onMove={(moves) => moves.forEach((m) => save(m))}
              onRestore={restore}
            />
          ) : habitsQ.isPending ? (
            <p role="status" className="sr-only">
              Loading habits…
            </p>
          ) : null}
        </SecondaryScroll>
      </div>
      <HabitSheet target={sheet} onOpenChange={(o) => !o && setSheet(null)} />
    </section>
  );
}

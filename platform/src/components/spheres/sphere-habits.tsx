// Sphere habits (#607): active habits linked to a sphere, independent of the Projects year selector.
// Tapping a row opens the habit page; "···" opens direct editing; "Add habit" pre-links this sphere.
import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { HabitRow } from "~/components/habits/habit-list";
import { Icon } from "~/components/icons/icon";
import { HabitSheet, type HabitSheetTarget } from "~/components/today/habit-sheet";
import { AddButton } from "~/components/ui/add-button";
import type { Row } from "~/data/collections";
import { useCollection } from "~/data/use-data";
import { today } from "~/lib/dates";
import { habitListGroups, habitPlanText } from "~/lib/habits";

export function SphereHabits({
  sphereId,
  spheres,
}: {
  sphereId: string;
  spheres: Row<"spheres">[];
}) {
  const habitsQ = useCollection("habits");
  const projects = useCollection("projects").data ?? [];
  const navigate = useNavigate();
  const [sheet, setSheet] = useState<HabitSheetTarget>(null);

  const items = useMemo(
    () =>
      habitListGroups(habitsQ.data ?? []).active.filter((h) =>
        (h.sphereIds ?? []).includes(sphereId),
      ),
    [habitsQ.data, sphereId],
  );

  const sphereTitle = (id: string) => {
    const s = spheres.find((x) => x.id === id && !x.deletedAt);
    return s ? s.title.trim() || "Untitled" : "";
  };

  const projectTitle = (id: string | null | undefined) => {
    const p = id ? projects.find((x) => x.id === id && !x.deletedAt) : undefined;
    return p ? p.title.trim() || "Untitled" : "";
  };

  return (
    <div data-slot="pjsec" className="pjsec" data-sec="habits">
      <div className="parthead">
        <h2>
          HABITS
          {items.length ? <span className="count">{items.length}</span> : null}
        </h2>
      </div>

      {items.length ? (
        <div data-slot="tasks" data-list="sphere-habits" className="flex flex-col">
          {items.map((h) => {
            const alsoIn = (h.sphereIds ?? [])
              .filter((id) => id !== sphereId)
              .map(sphereTitle)
              .filter(Boolean);
            return (
              <HabitRow
                key={h.id}
                habit={h}
                meta={[
                  habitPlanText(h),
                  alsoIn.length ? `Also in ${alsoIn.join(", ")}` : "",
                  projectTitle(h.projectId),
                ]}
                onOpen={() => void navigate({ to: "/habits/$habitId", params: { habitId: h.id } })}
                onEdit={() => setSheet({ mode: "edit", habitId: h.id, day: today() })}
              />
            );
          })}
        </div>
      ) : (
        <p data-slot="nowhint">No active habits in this sphere</p>
      )}

      <AddButton
        className="mt-sp-4"
        icon={<Icon name="plus" size={19} stroke={2.2} />}
        onClick={() => setSheet({ mode: "new", day: today(), part: "any", sphereIds: [sphereId] })}
      >
        Add habit
      </AddButton>

      <HabitSheet
        target={sheet}
        onOpenChange={(open) => {
          if (!open) setSheet(null);
        }}
      />
    </div>
  );
}

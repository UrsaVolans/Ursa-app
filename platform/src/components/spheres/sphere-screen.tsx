// Sphere screen (#5, #607): header with sphere-colored halo, glowing icon, large title, ‹ › to adjacent
// spheres in order, muted "includes"; below: vision and three tabs (Projects | Habits | Activity).
// Editing a sphere is a sheet opened by "…", as with a project (owner decision of 2026-12-11).
// Design: see the sphere screen in docs/design-spec.md.
import { Link, useNavigate } from "@tanstack/react-router";
import { type CSSProperties, useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { Glow, Icon } from "~/components/icons/icon";
import { VisionText } from "~/components/projects/vision-text";
import { SphereActivity } from "~/components/spheres/sphere-activity";
import { SphereEdit, type SphereEditTarget } from "~/components/spheres/sphere-edit";
import { SphereHabits } from "~/components/spheres/sphere-habits";
import { SphereProjects } from "~/components/spheres/sphere-projects";
import { Round } from "~/components/ui/button";
import { Segmented } from "~/components/ui/segmented";
import { useCollection } from "~/data/use-data";
import { sphereNeighbors } from "~/lib/spheres";

type SphereTab = "projects" | "habits" | "activity";

const SPHERE_TABS: { value: SphereTab; label: string }[] = [
  { value: "projects", label: "Projects" },
  { value: "habits", label: "Habits" },
  { value: "activity", label: "Activity" },
];

export function SphereScreen({ sphereId }: { sphereId: string }) {
  const { data } = useCollection("spheres");
  const spheres = data ?? [];
  const navigate = useNavigate();
  const [edit, setEdit] = useState<SphereEditTarget>(null);
  const [tabState, setTabState] = useState<{ sphereId: string; tab: SphereTab }>({
    sphereId,
    tab: "projects",
  });
  const activeTab: SphereTab = tabState.sphereId === sphereId ? tabState.tab : "projects";

  const sphere = spheres.find((s) => s.id === sphereId && !s.deletedAt);

  const back = (
    <Round asChild aria-label="Back">
      <Link to="/spheres">
        <Icon name="back" stroke={2} />
      </Link>
    </Round>
  );

  if (!sphere) {
    // Sphere missing (deleted / invalid route) — header with Back button, matching project screen.
    return (
      <section aria-label="Sphere">
        <CloudNotice colls={["spheres"]} />
        <div data-slot="phead">
          {back}
          <span data-slot="phtitle" />
        </div>
      </section>
    );
  }

  const { prev, next } = sphereNeighbors(spheres, sphere.id);
  // Swiping/stepping between spheres does not build history: Back returns straight to the list.
  const go = (id: string) =>
    void navigate({ to: "/spheres/$sphereId", params: { sphereId: id }, replace: true });
  const openEdit = () => setEdit({ id: sphere.id });

  return (
    <section
      aria-label="Sphere"
      data-sphere-screen
      style={{ "--sc": sphere.color } as CSSProperties}
    >
      <CloudNotice colls={["spheres", "projects", "habits"]} />
      {/* sky and panel are theme D hooks (theme-d.css); ordinary blocks in themes A–C */}
      <div data-slot="sky">
        <div data-slot="phead">
          {back}
          <span data-slot="phtitle" />
          <Round aria-label="Sphere settings" onClick={openEdit}>
            <Icon name="more" size={20} />
          </Round>
        </div>

        <div data-slot="sphhead">
          <Glow color={sphere.color} icon={sphere.icon} size="xl" />
          <div data-slot="sphname">
            <Round
              aria-label={prev ? `Previous sphere: ${prev.title}` : "Previous sphere"}
              disabled={!prev}
              onClick={() => prev && go(prev.id)}
            >
              <Icon name="back" stroke={2} />
            </Round>
            <h1>{sphere.title.trim() || "Untitled"}</h1>
            <Round
              data-slot="sphnext"
              aria-label={next ? `Next sphere: ${next.title}` : "Next sphere"}
              disabled={!next}
              onClick={() => next && go(next.id)}
            >
              <Icon name="back" stroke={2} />
            </Round>
          </div>
          {sphere.includes.trim() ? <p data-slot="sphinc">{sphere.includes}</p> : null}
        </div>
      </div>

      <div data-slot="panel">
        {sphere.vision.trim() ? (
          <VisionText text={sphere.vision} onOpenSettings={openEdit} />
        ) : (
          <button type="button" data-slot="pjaddv" onClick={openEdit}>
            <Icon name="plus" size={18} stroke={2} />
            Add vision
          </button>
        )}

        <Segmented
          label="Sphere section"
          className="mt-sp-6"
          value={activeTab}
          onChange={(value) => setTabState({ sphereId: sphere.id, tab: value })}
          options={SPHERE_TABS}
        />

        {activeTab === "projects" ? (
          <SphereProjects sphereId={sphere.id} spheres={spheres} />
        ) : activeTab === "habits" ? (
          <SphereHabits sphereId={sphere.id} spheres={spheres} />
        ) : (
          <SphereActivity sphereId={sphere.id} />
        )}
      </div>

      <SphereEdit
        target={edit}
        onOpenChange={(open) => {
          if (!open) setEdit(null);
        }}
        spheres={spheres}
        onRemoved={() => void navigate({ to: "/spheres" })}
      />
    </section>
  );
}

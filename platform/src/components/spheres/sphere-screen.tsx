// Sphere screen: Back and "···", the icon with the name and context, the vision and the tabs
// Projects, Habits, Activity. Target: docs/design-reference.md, "Sphere screen"; look:
// styles/sphere-screen.css.
import { useRef, useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { Icon } from "~/components/icons/icon";
import { SecondaryScroll, SecondarySky } from "~/components/shell/secondary-sky";
import { useGoBack } from "~/components/shell/use-go-back";
import { SphereActivity } from "~/components/spheres/sphere-activity";
import { SphereForm, type SphereFormTarget } from "~/components/spheres/sphere-form";
import { SphereHabits } from "~/components/spheres/sphere-habits";
import { SphereMark } from "~/components/spheres/sphere-mark";
import { SphereMenu } from "~/components/spheres/sphere-menu";
import { SphereProjects } from "~/components/spheres/sphere-projects";
import { type SphereTab, useSpherePlaces } from "~/components/spheres/use-sphere-places";
import { useSphereRemoval } from "~/components/spheres/use-sphere-removal";
import { Round } from "~/components/ui/button";
import { Segmented } from "~/components/ui/segmented";
import type { Row } from "~/data/collections";
import { useCollection } from "~/data/use-data";
import { sphereContextLine } from "~/lib/spheres";

const TABS: { value: SphereTab; label: string }[] = [
  { value: "projects", label: "Projects" },
  { value: "habits", label: "Habits" },
  { value: "activity", label: "Activity" },
];

export function SphereScreen({ sphereId }: { sphereId: string }) {
  const spheres = useCollection("spheres").data ?? [];
  const goBack = useGoBack("/spheres");
  const sphere = spheres.find((s) => s.id === sphereId && !s.deletedAt);

  return (
    <section aria-label="Sphere" data-sec-page="sphere">
      <SecondarySky />
      {sphere ? (
        <Screen key={sphere.id} sphere={sphere} spheres={spheres} onBack={goBack} />
      ) : (
        <>
          <div data-slot="sec-head">
            <Back onBack={goBack} />
          </div>
          <div data-slot="sec-panel">
            <SecondaryScroll>
              <CloudNotice colls={["spheres"]} />
            </SecondaryScroll>
          </div>
        </>
      )}
    </section>
  );
}

function Back({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" data-slot="pj-back" onClick={onBack}>
      ‹ Spheres
    </button>
  );
}

function Screen({
  sphere,
  spheres,
  onBack,
}: {
  sphere: Row<"spheres">;
  spheres: Row<"spheres">[];
  onBack: () => void;
}) {
  const projects = useCollection("projects").data ?? [];
  const goList = useGoBack("/spheres");
  const removeSphere = useSphereRemoval();
  const scrollRef = useRef<HTMLDivElement>(null);
  const places = useSpherePlaces(scrollRef);
  const [menu, setMenu] = useState(false);
  const [form, setForm] = useState<SphereFormTarget>(null);
  const context = sphereContextLine(sphere, projects);
  const vision = sphere.vision.trim();

  return (
    <>
      <div data-slot="sec-head">
        <Back onBack={onBack} />
        <div data-slot="pj-head-acts">
          <Round aria-label="More" aria-haspopup="dialog" onClick={() => setMenu(true)}>
            <Icon name="more" size={20} />
          </Round>
        </div>
      </div>

      <div data-slot="sec-panel">
        <SecondaryScroll ref={scrollRef} onScroll={places.onScroll}>
          <CloudNotice colls={["spheres", "projects", "habits", "habitMarks", "tasks"]} />
          <header data-slot="sph-head">
            <SphereMark icon={sphere.icon} color={sphere.color} size={24} />
            <div>
              <h1>{sphere.title.trim() || "Untitled"}</h1>
              {context ? <p data-slot="sph-context">{context}</p> : null}
            </div>
          </header>
          <button
            type="button"
            data-slot="sph-vision"
            data-empty={vision ? undefined : ""}
            onClick={() => setForm({ id: sphere.id, at: "vision" })}
          >
            <span>{vision || "+ Add vision"}</span>
          </button>
          <div data-slot="sph-tabs">
            <Segmented
              label="Sphere section"
              value={places.tab}
              onChange={(tab) => places.show({ tab })}
              options={TABS}
            />
          </div>

          {places.tab === "projects" ? (
            <SphereProjects
              sphereId={sphere.id}
              spheres={spheres}
              year={places.year}
              onYear={(year) => places.show({ year })}
            />
          ) : places.tab === "habits" ? (
            <SphereHabits sphereId={sphere.id} />
          ) : (
            <SphereActivity
              sphere={sphere}
              anchor={places.anchor}
              onAnchor={(anchor) => places.show({ anchor })}
            />
          )}
        </SecondaryScroll>
      </div>

      <SphereMenu
        sphere={menu ? sphere : null}
        onClose={() => setMenu(false)}
        onEdit={() => setForm({ id: sphere.id })}
        onRemove={() => {
          if (removeSphere(sphere)) goList();
        }}
      />
      <SphereForm
        target={form}
        onOpenChange={(open) => !open && setForm(null)}
        spheres={spheres}
        projects={projects}
        onRemoved={goList}
      />
    </>
  );
}

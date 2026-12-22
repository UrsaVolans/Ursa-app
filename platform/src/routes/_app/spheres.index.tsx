import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { SkyArt } from "~/components/shell/sky-art";
import { OnboardSheet } from "~/components/spheres/onboard";
import { SphereDash } from "~/components/spheres/sphere-dash";
import { SphereEdit, type SphereEditTarget } from "~/components/spheres/sphere-edit";
import { SphereHairline, SpherePeriod, useSphereSky } from "~/components/spheres/sphere-horizon";
import { SphereList } from "~/components/spheres/sphere-list";
import { SpherePulldown } from "~/components/spheres/sphere-pulldown";
import { collectionQuery, useCollection } from "~/data/use-data";

// Spheres and first-run onboarding (P5.2, #190). Reference: prototype, #onboard / #sphereEd.
// Tapping a sphere opens its screen (#5) where editing lives under "…"; sheet here is only for adding a sphere.
export const Route = createFileRoute("/_app/spheres/")({
  staticData: { view: "spheres" },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.prefetchQuery(collectionQuery("spheres")),
      context.queryClient.prefetchQuery(collectionQuery("projects")),
      context.queryClient.prefetchQuery(collectionQuery("sphereRatings")),
      context.queryClient.prefetchQuery(collectionQuery("spherePeriodNotes")),
      context.queryClient.prefetchQuery(collectionQuery("settings")),
    ]),
  component: Spheres,
});

function Spheres() {
  const { data } = useCollection("spheres");
  const { data: projectsData } = useCollection("projects");
  const spheres = data ?? [];
  const projects = projectsData ?? [];
  const sky = useSphereSky(spheres);
  const [edit, setEdit] = useState<SphereEditTarget>(null);
  const [onboard, setOnboard] = useState(false);
  const navigate = useNavigate();

  return (
    <section aria-label="Spheres">
      <CloudNotice colls={["spheres", "settings"]} />
      <SkyArt screen="spheres" />
      {/* sky and panel anchor Theme D (theme-d.css); plain wrappers in themes A–C */}
      <div data-slot="sky">
        <div data-slot="top" data-hero="">
          <h1>Spheres</h1>
          <SpherePeriod
            kind={sky.kind}
            label={sky.label}
            canNext={sky.canNext}
            onKind={sky.setKind}
            onShift={sky.shift}
          />
        </div>
        <SphereHairline bands={sky.bands} />
      </div>
      <SpherePulldown
        dash={
          spheres.some((s) => !s.deletedAt && !s.archived) ? (
            <SphereDash rows={sky.rows} from={sky.range.from} to={sky.range.to} />
          ) : null
        }
      >
        <SphereList
          spheres={spheres}
          projects={projects}
          onOpen={(id) => void navigate({ to: "/spheres/$sphereId", params: { sphereId: id } })}
          onEdit={(id) => setEdit({ id })}
          onNew={() => setEdit("new")}
          onOpenOnboard={() => setOnboard(true)}
        />
      </SpherePulldown>
      <SphereEdit
        target={edit}
        onOpenChange={(open) => {
          if (!open) setEdit(null);
        }}
        spheres={spheres}
      />
      <OnboardSheet open={onboard} onOpenChange={setOnboard} />
    </section>
  );
}

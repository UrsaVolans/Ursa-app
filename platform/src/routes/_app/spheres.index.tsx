import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { OnboardSheet } from "~/components/spheres/onboard";
import { SphereDash } from "~/components/spheres/sphere-dash";
import { SphereEdit, type SphereEditTarget } from "~/components/spheres/sphere-edit";
import { SphereList } from "~/components/spheres/sphere-list";
import { SpherePulldown } from "~/components/spheres/sphere-pulldown";
import { collectionQuery, useCollection } from "~/data/use-data";

// Spheres and first-run onboarding (P5.2, #190). Reference: app/js/spheres.js, #onboard / #sphereEd.
// Tapping a sphere opens its screen (#5) where editing lives under "…"; sheet here is only for adding a sphere.
export const Route = createFileRoute("/_app/spheres/")({
  staticData: { view: "spheres" },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.prefetchQuery(collectionQuery("spheres")),
      context.queryClient.prefetchQuery(collectionQuery("settings")),
    ]),
  component: Spheres,
});

function Spheres() {
  const { data } = useCollection("spheres");
  const spheres = data ?? [];
  const [edit, setEdit] = useState<SphereEditTarget>(null);
  const [onboard, setOnboard] = useState(false);
  const navigate = useNavigate();

  return (
    <section aria-label="Сферы">
      <CloudNotice colls={["spheres", "settings"]} />
      {/* sky and panel anchor Theme D (theme-d.css); plain wrappers in themes A–C */}
      <div data-slot="sky">
        <div data-slot="top">
          <h1>Сферы</h1>
        </div>
      </div>
      <SpherePulldown
        dash={
          spheres.some((s) => !s.deletedAt && !s.archived) ? <SphereDash spheres={spheres} /> : null
        }
      >
        <SphereList
          spheres={spheres}
          onOpen={(id) => void navigate({ to: "/spheres/$sphereId", params: { sphereId: id } })}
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

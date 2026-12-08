import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { OnboardSheet } from "~/components/spheres/onboard";
import { SphereEdit, type SphereEditTarget } from "~/components/spheres/sphere-edit";
import { SphereList } from "~/components/spheres/sphere-list";
import { collectionQuery, useCollection } from "~/data/use-data";

// «Сферы» и первый запуск (П5.2, #190). Образец — app/js/spheres.js, шторки #onboard / #sphereEd.
export const Route = createFileRoute("/_app/spheres")({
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

  return (
    <section aria-label="Сферы">
      <CloudNotice colls={["spheres", "settings"]} />
      <div data-slot="top">
        <h1>Сферы</h1>
      </div>
      <SphereList
        spheres={spheres}
        onEdit={(id) => setEdit(id ? { id } : "new")}
        onOpenOnboard={() => setOnboard(true)}
      />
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

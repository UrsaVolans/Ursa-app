import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { OnboardSheet } from "~/components/spheres/onboard";
import { SphereEdit, type SphereEditTarget } from "~/components/spheres/sphere-edit";
import { SphereDash } from "~/components/spheres/sphere-dash";
import { SphereList } from "~/components/spheres/sphere-list";
import { SummaryPulldown } from "~/components/today/summary-pulldown";
import { collectionQuery, useCollection } from "~/data/use-data";

// «Сферы» и первый запуск (П5.2, #190). Образец — app/js/spheres.js, шторки #onboard / #sphereEd.
// Тап по сфере открывает её экран (#5), правка — там, в «…»; здесь шторка — только «Добавить сферу».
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
      <div data-slot="top">
        <h1>Сферы</h1>
      </div>
      {spheres.some((s) => !s.deletedAt && !s.archived) ? (
        <SummaryPulldown
          hintKey="lifeapp.spheresHint"
          hint="Потяни полоску вниз — там колесо баланса"
          what="колесо баланса"
        >
          <SphereDash spheres={spheres} />
        </SummaryPulldown>
      ) : null}
      <SphereList
        spheres={spheres}
        onOpen={(id) => void navigate({ to: "/spheres/$sphereId", params: { sphereId: id } })}
        onNew={() => setEdit("new")}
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

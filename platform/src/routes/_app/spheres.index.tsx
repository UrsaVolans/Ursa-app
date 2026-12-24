import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { Pulldown } from "~/components/shell/pulldown";
import { SkyArt } from "~/components/shell/sky-art";
import { OnboardSheet } from "~/components/spheres/onboard";
import { SphereDash } from "~/components/spheres/sphere-dash";
import { SphereEdit, type SphereEditTarget } from "~/components/spheres/sphere-edit";
import { SphereHairline, SpherePeriod, useSphereSky } from "~/components/spheres/sphere-horizon";
import { SphereList } from "~/components/spheres/sphere-list";
import { collectionQuery, useCollection } from "~/data/use-data";
import { liveSpheres } from "~/lib/spheres";

// Spheres: the list, the Stars summary behind it and the first-run choice.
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
  // Without spheres there is nothing to show for a period: only the title stays
  const has = liveSpheres(spheres).length > 0;

  return (
    <section aria-label="Spheres" data-main="spheres">
      <SkyArt screen="spheres" />
      <div data-slot="sky">
        <h1>Spheres</h1>
        {has ? (
          <>
            <SpherePeriod
              kind={sky.kind}
              label={sky.label}
              canNext={sky.canNext}
              onKind={sky.setKind}
              onShift={sky.shift}
            />
            <SphereHairline bands={sky.bands} />
          </>
        ) : null}
      </div>
      <Pulldown
        screen="spheres"
        names={{
          closed: (
            <>
              <span data-theme-name="atlas">✦ Stars &amp; reflection</span>
              <span data-theme-name="frosted">Light &amp; balance</span>
            </>
          ),
          open: "Back to spheres",
          show: "Show sphere stars",
          hide: "Hide sphere stars",
        }}
        summary={
          has ? (
            <SphereDash rows={sky.rows} kind={sky.kind} from={sky.range.from} to={sky.range.to} />
          ) : null
        }
      >
        <CloudNotice colls={["spheres", "settings"]} />
        <SphereList
          spheres={spheres}
          projects={projects}
          onOpen={(id) => void navigate({ to: "/spheres/$sphereId", params: { sphereId: id } })}
          onEdit={(id) => setEdit({ id })}
          onNew={() => setEdit("new")}
          onOpenOnboard={() => setOnboard(true)}
        />
      </Pulldown>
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

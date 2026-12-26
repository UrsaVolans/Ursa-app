import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ListGate } from "~/components/cloud-notice";
import { GlassEdge } from "~/components/shell/glass-edge";
import { Pulldown } from "~/components/shell/pulldown";
import { SkyArt } from "~/components/shell/sky-art";
import { FirstRun, NoSpheres } from "~/components/spheres/first-run";
import { SphereDash } from "~/components/spheres/sphere-dash";
import { SphereForm, type SphereFormTarget } from "~/components/spheres/sphere-form";
import { SphereHairline, SpherePeriod, useSphereSky } from "~/components/spheres/sphere-horizon";
import { SphereList } from "~/components/spheres/sphere-list";
import { collectionQuery, useCollection, waitOnServer } from "~/data/use-data";
import { liveSpheres } from "~/lib/spheres";

// Spheres: the list, the Stars summary behind it and the first-run choice.
// Without any sphere the panel holds the first run or, once that was answered, a quiet state.
export const Route = createFileRoute("/_app/spheres/")({
  staticData: { view: "spheres" },
  loader: ({ context }) =>
    waitOnServer(
      Promise.all([
        context.queryClient.prefetchQuery(collectionQuery("spheres")),
        context.queryClient.prefetchQuery(collectionQuery("projects")),
        context.queryClient.prefetchQuery(collectionQuery("sphereRatings")),
        context.queryClient.prefetchQuery(collectionQuery("spherePeriodNotes")),
        context.queryClient.prefetchQuery(collectionQuery("settings")),
      ]),
    ),
  component: Spheres,
});

function Spheres() {
  const { data, isSuccess } = useCollection("spheres");
  const settingsQ = useCollection("settings");
  const { data: projectsData } = useCollection("projects");
  const spheres = data ?? [];
  const projects = projectsData ?? [];
  const sky = useSphereSky(spheres);
  const [edit, setEdit] = useState<SphereFormTarget>(null);
  /** "Choose spheres" of the quiet state */
  const [choosing, setChoosing] = useState(false);
  const navigate = useNavigate();
  // Without spheres there is nothing to show for a period: only the title stays
  const has = liveSpheres(spheres).length > 0;
  if (has && choosing) setChoosing(false);
  // Nothing is shown in place of the list until both answers are there
  const empty = isSuccess && settingsQ.isSuccess && !has;
  const answered = !!settingsQ.data?.find((x) => x.id === "main" && !x.deletedAt)?.spheresSetup;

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
        glass={<GlassEdge />}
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
        <ListGate colls={["spheres", "settings"]} what="spheres">
          {has ? (
            <SphereList
              spheres={spheres}
              projects={projects}
              onOpen={(id) => void navigate({ to: "/spheres/$sphereId", params: { sphereId: id } })}
              onEdit={(id) => setEdit({ id })}
              onNew={() => setEdit("new")}
            />
          ) : !empty ? null : answered && !choosing ? (
            <NoSpheres onChoose={() => setChoosing(true)} />
          ) : (
            <FirstRun onDone={() => setChoosing(false)} />
          )}
        </ListGate>
      </Pulldown>
      <SphereForm
        target={edit}
        onOpenChange={(open) => {
          if (!open) setEdit(null);
        }}
        spheres={spheres}
        projects={projects}
      />
    </section>
  );
}

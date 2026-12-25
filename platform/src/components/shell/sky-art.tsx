// Sky artwork of the main screens: pure decoration behind the panel.
// Frosted Light: a lake landscape in separate layers — still picture, aurora, treeline, plants and
// lights (the living ones are drawn by sky-life.tsx). Celestial Atlas: an engraved chart per screen —
// the Bear over the night coast on Today, the Swift on Projects, a star chart on Spheres;
// Menu shows the lake and the paper of Spheres.
// CSS picks the layers per theme and screen, and moves them with the summary panel (--pull):
// styles/sky-art.css.
import { SkyAurora, SkyLife } from "~/components/shell/sky-life";

export function SkyArt({ screen }: { screen: "today" | "projects" | "spheres" | "menu" }) {
  return (
    <>
      {/* Its own layer, below Window Light and Cloud Shadow (#555) */}
      <div data-slot="landscape" data-screen={screen} aria-hidden="true">
        <SkyAurora screen={screen} />
      </div>
      <div data-slot="sky-art" data-screen={screen} data-pull="" aria-hidden="true">
        <div data-art="chart">
          <i data-art="night" />
          {screen === "today" ? (
            <>
              <div data-art="figure">
                <i data-art="marks" />
                <i data-art="bear" />
                <span data-art="foil">
                  <i />
                </span>
              </div>
              <i data-art="coast" />
              <i data-art="paper" />
            </>
          ) : null}
          {screen === "projects" ? <i data-art="swift" /> : null}
        </div>
        <i data-art="treeline" />
        <SkyLife screen={screen} />
      </div>
    </>
  );
}

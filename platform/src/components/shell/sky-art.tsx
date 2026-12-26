// Sky artwork of the main screens: pure decoration behind the panel.
// Frosted Light, from back to front: still picture and aurora (landscape), shore, stars and stems
// (sky-art), then everything that lies in front of them (sky-air): the light of the window and the
// cloud shadow of Today, the nearest stem, fireflies. The panel hides sky-air: it ends at the edge of the
// glass. The living layers are drawn by sky-life.tsx.
// Celestial Atlas: an engraved chart per screen — the Bear over the night coast on Today, the Swift on
// Projects, a star chart on Spheres; Menu shows the lake and the paper of Spheres.
// CSS picks the layers per theme and screen, and moves them with the summary panel (--pull):
// styles/sky-art.css.
import { useRef } from "react";
import { SkyAurora, SkyFront, SkyLife } from "~/components/shell/sky-life";

/** Light from the window high on the right and a slow cloud: only on Today (theme-d.css, #532) */
function WindowLight() {
  return (
    <>
      <div data-slot="window-light">
        <i data-slot="wl-pool" />
        <i data-slot="wl-beam" />
        <i data-slot="wl-shade" />
      </div>
      <div data-slot="cloud-shadow">
        <i data-slot="cloud-lobe" />
      </div>
    </>
  );
}

export function SkyArt({ screen }: { screen: "today" | "projects" | "spheres" | "menu" }) {
  const front = useRef<HTMLCanvasElement>(null);
  return (
    <>
      {/* Its own layer at the very back (#555) */}
      <div data-slot="landscape" data-screen={screen} aria-hidden="true">
        <SkyAurora screen={screen} />
        {screen === "projects" || screen === "spheres" ? <i data-slot="lake-reflection" /> : null}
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
        <SkyLife screen={screen} front={front} />
      </div>
      <div data-slot="sky-air" data-screen={screen} data-pull="" aria-hidden="true">
        <div>
          {screen === "today" ? <WindowLight /> : null}
          <SkyFront screen={screen} canvas={front} />
        </div>
      </div>
    </>
  );
}

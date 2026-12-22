// Sky artwork of the Wave 1 themes (#538, #540, #558): pure decoration behind the panel glass.
// Frosted Light: a lake landscape in separate layers — still picture, aurora, treeline, plants and
// lights (the living ones are drawn by sky-life.tsx). Celestial Atlas: an engraving per screen
// (Bear, Swift, astrolabe) as monochrome SVG masks from public/art. CSS picks the pieces per theme
// and screen (styles/sky-art.css).
import { SkyAurora, SkyLife } from "~/components/shell/sky-life";

const PIECES = {
  today: ["bear", "stars", "treeline"],
  projects: ["swift", "treeline"],
  spheres: ["astrolabe", "treeline"],
} as const;

export function SkyArt({ screen }: { screen: keyof typeof PIECES }) {
  return (
    <>
      {/* Its own layer, below Window Light and Cloud Shadow (#555) */}
      <div data-slot="landscape" data-screen={screen} aria-hidden="true">
        <SkyAurora screen={screen} />
      </div>
      <div data-slot="sky-art" data-screen={screen} aria-hidden="true">
        {PIECES[screen].map((piece) => (
          <i key={piece} data-art={piece} />
        ))}
        <SkyLife screen={screen} />
      </div>
    </>
  );
}

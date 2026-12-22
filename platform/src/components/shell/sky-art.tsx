// Sky artwork of the Wave 1 themes (#538, #540): pure decoration behind the panel glass.
// Today: the engraved Bear (Celestial Atlas), the landscape image, treeline and umbel
// stems (Frosted Light).
// Projects: the golden Swift (Atlas), the treeline (Frosted). CSS picks the pieces per theme and
// screen; each is a monochrome SVG mask from public/art (styles/sky-art.css).
const PIECES = {
  today: ["bear", "stars", "treeline", "stems"],
  projects: ["swift", "treeline"],
  spheres: ["astrolabe", "treeline"],
} as const;

export function SkyArt({ screen }: { screen: keyof typeof PIECES }) {
  return (
    <>
      {/* Its own layer, below Window Light and Cloud Shadow (#555) */}
      {screen === "today" && <i data-slot="landscape" aria-hidden="true" />}
      <div data-slot="sky-art" data-screen={screen} aria-hidden="true">
        {PIECES[screen].map((piece) => (
          <i key={piece} data-art={piece} />
        ))}
      </div>
    </>
  );
}

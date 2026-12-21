// Today sky artwork for the Wave 1 themes (#538): the engraved Bear constellation in Celestial Atlas,
// the treeline horizon and umbel stems in Frosted Light. Pure decoration behind the panel glass;
// each layer is a monochrome SVG mask from public/art, tinted by theme tokens (styles/today-skin.css).
export function TodayArt() {
  return (
    <div data-slot="today-art" aria-hidden="true">
      <i data-art="bear" />
      <i data-art="stars" />
      <i data-art="treeline" />
      <i data-art="stems" />
    </div>
  );
}

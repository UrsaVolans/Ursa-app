// The sky behind a secondary screen (calendar, notes): no landscape; Frosted Light adds the light
// of the window. Look: styles/secondary.css.
export function SecondarySky() {
  return (
    <div data-slot="sec-sky" aria-hidden="true">
      <i data-slot="sec-beam" />
    </div>
  );
}

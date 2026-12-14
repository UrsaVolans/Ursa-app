// Temporary diagnostic for #387 (white bottom bar on iPhone): reports viewport metrics
// seen by the standalone app. Remove once the issue is closed.
/** Measure how many CSS pixels iPhone allocates for a given CSS length via an invisible element. */
function measure(css: string): number {
  const el = document.createElement("div");
  el.style.position = "fixed";
  el.style.visibility = "hidden";
  el.style.height = css;
  document.body.append(el);
  const h = Math.round(el.getBoundingClientRect().height);
  el.remove();
  return h;
}

/** Populate viewport dimension readout once the paragraph mounts. */
function fill(el: HTMLParagraphElement | null) {
  if (!el) return;
  const nav = navigator as Navigator & { standalone?: boolean };
  el.textContent = [
    `экран ${screen.width}×${screen.height}`,
    `окно ${innerWidth}×${innerHeight}`,
    `vh ${measure("100vh")}, dvh ${measure("100dvh")}, lvh ${measure("100lvh")}, % ${measure("100%")}`,
    `поля ${measure("env(safe-area-inset-top)")}/${measure("env(safe-area-inset-bottom)")}`,
    nav.standalone ? "с «Домой»" : "в браузере",
  ].join(" · ");
}

export function ScreenInfo() {
  return <p data-slot="screen-info" className="mt-sp-3 text-small text-ink3" ref={fill} />;
}

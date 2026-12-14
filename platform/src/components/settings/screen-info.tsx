// Временно, для #387 (белая полоса на iPhone): по одному снимку этой строки видно,
// какую высоту iPhone даёт приложению. Убрать, когда полосу исправим.
/** Сколько точек iPhone отводит под высоту `css` — меряем невидимым блоком. */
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

/** Строка с размерами: заполняется, когда абзац появился на странице. */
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

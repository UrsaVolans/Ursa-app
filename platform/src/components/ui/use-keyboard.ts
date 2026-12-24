// Keyboard under an open sheet (#655): html gets data-kb with the keyboard height (--kb) and the
// height left above it (--vvh), so sheets stand on the keyboard instead of hiding behind it.
// The edited line is scrolled into view inside the sheet.
import { useEffect } from "react";

/** A smaller change of the visible height is a browser toolbar, not the keyboard. */
const KEYBOARD_MIN = 120;

let users = 0;

function paint() {
  const root = document.documentElement;
  const view = window.visualViewport;
  const kb =
    users && view && view.scale === 1
      ? Math.round(root.clientHeight - view.height - view.offsetTop)
      : 0;
  if (!view || kb < KEYBOARD_MIN) {
    delete root.dataset.kb;
    root.style.removeProperty("--kb");
    root.style.removeProperty("--vvh");
    return;
  }
  root.dataset.kb = "";
  root.style.setProperty("--kb", `${kb}px`);
  root.style.setProperty("--vvh", `${Math.round(view.height)}px`);
  showField();
}

/** Scroll the body of the sheet, and only it, until the focused field is inside. */
function showField() {
  const field = document.activeElement;
  const body = field?.closest('[data-slot="sheet-body"]');
  if (!field || !body) return;
  const f = field.getBoundingClientRect();
  const b = body.getBoundingClientRect();
  if (f.top < b.top) body.scrollTop -= b.top - f.top;
  else if (f.bottom > b.bottom) body.scrollTop += Math.min(f.bottom - b.bottom, f.top - b.top);
}

export function useKeyboard(open: boolean) {
  useEffect(() => {
    const view = window.visualViewport;
    if (!open || !view) return;
    users += 1;
    paint();
    view.addEventListener("resize", paint);
    view.addEventListener("scroll", paint);
    document.addEventListener("focusin", showField);
    return () => {
      users -= 1;
      view.removeEventListener("resize", paint);
      view.removeEventListener("scroll", paint);
      document.removeEventListener("focusin", showField);
      paint();
    };
  }, [open]);
}

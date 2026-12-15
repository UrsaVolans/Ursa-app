// Shared helper to scroll selected element to strip center — matches scrollSelIntoCenter in app/js/today.js (#51).

/** Smoothness: instant when prefers-reduced-motion is enabled. */
export function calendarScrollBehavior(smooth: boolean): ScrollBehavior {
  if (typeof matchMedia === "undefined") return smooth ? "smooth" : "auto";
  return smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto";
}

/** Scroll an element horizontally into the center of a strip container. */
export function scrollSelIntoCenter(box: HTMLElement, sel: HTMLElement, smooth: boolean): void {
  if (!sel.offsetWidth) return;
  const br = box.getBoundingClientRect();
  const sr = sel.getBoundingClientRect();
  box.scrollTo({
    left: box.scrollLeft + (sr.left + sr.right) / 2 - (br.left + br.right) / 2,
    behavior: calendarScrollBehavior(smooth),
  });
}

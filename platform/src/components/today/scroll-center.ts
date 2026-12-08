// Общая прокрутка выбранного элемента в центр полосы — как scrollSelIntoCenter в app/js/today.js (#51).

/** Плавность: при prefers-reduced-motion — мгновенно. */
export function calendarScrollBehavior(smooth: boolean): ScrollBehavior {
  if (typeof matchMedia === "undefined") return smooth ? "smooth" : "auto";
  return smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto";
}

/** Поставить элемент в центр полосы по горизонтали. */
export function scrollSelIntoCenter(
  box: HTMLElement,
  sel: HTMLElement,
  smooth: boolean,
): void {
  if (!sel.offsetWidth) return;
  const br = box.getBoundingClientRect();
  const sr = sel.getBoundingClientRect();
  box.scrollTo({
    left: box.scrollLeft + (sr.left + sr.right) / 2 - (br.left + br.right) / 2,
    behavior: calendarScrollBehavior(smooth),
  });
}

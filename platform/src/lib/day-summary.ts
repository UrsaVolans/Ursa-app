// Day summary of Today: time by sphere on the dial and in the list; auto-scroll while a task is dragged.
// Movement of the panel itself: lib/pulldown.ts.

/**
 * Auto-scroll speed (px/s) while dragging a task near the list edges: negative (up) near top,
 * positive (down) near bottom, scaling faster closer to the edge; 0 outside edge bands.
 */
export function edgeSpeed(y: number, top: number, bottom: number, edge: number, max: number) {
  if (bottom - top < edge * 2) return 0;
  if (y < top + edge) return -max * Math.min(1, (top + edge - y) / edge);
  if (y > bottom - edge) return max * Math.min(1, (y - (bottom - edge)) / edge);
  return 0;
}

/** One sphere (or "Other") with its minutes on the day-summary time dial (#538). */
export type DialPart = { id: string; label: string; minutes: number; color: string };
export type DialArc = DialPart & { from: number; to: number };

/** Shortest arc in degrees: a few minutes stay visible */
const LEAST = 2.5;

/**
 * Arcs of the time dial in degrees, clockwise from the top, largest share first. Every arc ends with a
 * small gap, wider from four spheres on.
 */
export function dialArcs(parts: readonly DialPart[]): DialArc[] {
  const shown = parts.filter((p) => p.minutes > 0).sort((a, b) => b.minutes - a.minutes);
  const total = shown.reduce((sum, p) => sum + p.minutes, 0);
  const gap = shown.length > 3 ? 3.6 : 2.8;
  let at = 0;
  return shown.map((p) => {
    const share = (p.minutes / total) * 360;
    const arc = { ...p, from: at, to: at + Math.max(LEAST, share - gap) };
    at += share;
    return arc;
  });
}

/**
 * Rows of the sphere list: up to three spheres are listed in full; from four up the two largest
 * are listed and the rest fold into one "N more spheres" row with their total.
 */
export function dialLegend(parts: readonly DialPart[]): {
  rows: DialPart[];
  rest: { count: number; minutes: number; parts: DialPart[] } | null;
} {
  const shown = parts.filter((p) => p.minutes > 0).sort((a, b) => b.minutes - a.minutes);
  if (shown.length <= 3) return { rows: shown, rest: null };
  const restParts = shown.slice(2);
  return {
    rows: shown.slice(0, 2),
    rest: {
      count: restParts.length,
      minutes: restParts.reduce((sum, p) => sum + p.minutes, 0),
      parts: restParts,
    },
  };
}

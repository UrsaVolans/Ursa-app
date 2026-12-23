// Parallel task time (#618): the timer records running stretches, and the day total counts every
// minute covered by several tasks once. Per-task durations stay full.
import type { TimeSegment } from "~/db/schema";

export type { TimeSegment };

/** Stretches kept per task and day; older ones are dropped. */
export const MAX_SEGMENTS = 200;

/** Valid stretches from untrusted data (localStorage, uploaded file); null when none are left. */
export function cleanSegments(raw: unknown): TimeSegment[] | null {
  if (!Array.isArray(raw)) return null;
  const out = raw.filter(
    (s): s is TimeSegment =>
      Array.isArray(s) &&
      s.length === 2 &&
      s.every((v) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0) &&
      s[1] > s[0],
  );
  return out.length ? out.slice(-MAX_SEGMENTS) : null;
}

/**
 * Stretches to keep after minutes change by hand: they stay while they fit into the new total,
 * otherwise nobody knows which of them the person removed, and all are dropped.
 */
export function segmentsAfterEdit(
  segments: readonly TimeSegment[] | null | undefined,
  minutes: number,
): TimeSegment[] | null {
  if (!segments?.length) return null;
  const covered = segments.reduce((sum, [from, to]) => sum + to - from, 0);
  // Recorded minutes are rounded, so half a minute per stretch is not a change
  return covered <= (minutes + segments.length / 2) * 60_000 ? [...segments] : null;
}

/**
 * `overlapMin`: how long two or more tasks ran together. `extraMin`: how much the plain sum of
 * durations exceeds the time really covered (differs from the overlap with three and more tasks).
 */
export function parallelMinutes(entries: readonly { segments?: readonly TimeSegment[] | null }[]): {
  overlapMin: number;
  extraMin: number;
} {
  const events = entries
    .flatMap((e) => e.segments ?? [])
    .flatMap(([from, to]) => [
      { t: from, d: 1 },
      { t: to, d: -1 },
    ])
    .sort((a, b) => a.t - b.t || a.d - b.d);
  let active = 0;
  let prev = 0;
  let overlap = 0;
  let extra = 0;
  for (const { t, d } of events) {
    if (active > 1) {
      overlap += t - prev;
      extra += (active - 1) * (t - prev);
    }
    active += d;
    prev = t;
  }
  return { overlapMin: Math.round(overlap / 60_000), extraMin: Math.round(extra / 60_000) };
}

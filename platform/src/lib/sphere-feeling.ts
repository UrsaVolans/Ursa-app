// Sphere feeling ratings (0–10, #155) and period notes (#545): pure helpers for Stars and sphere screen.
import { type Day, today } from "~/lib/dates";

export const FEELING_STOPS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export type SphereRatingLike = {
  id: string;
  sphereId: string;
  day: Day;
  value: number;
  deletedAt?: Date | string | null;
};

export type SpherePeriodNoteLike = {
  id: string;
  sphereId: string;
  periodKey: string;
  text: string;
  deletedAt?: Date | string | null;
};

/** Deterministic ID: at most one rating per sphere per day (matching habit marks). */
export function sphereRatingId(sphereId: string, day: Day): string {
  return `${sphereId}_${day}`;
}

export function spherePeriodKey(from: Day, to: Day): string {
  return `${from}_${to}`;
}

export function spherePeriodNoteId(sphereId: string, from: Day, to: Day): string {
  return `${sphereId}_${spherePeriodKey(from, to)}`;
}

/** Day recorded when rating inside [from, to]: today if inside the period, otherwise the period's last day. */
export function ratingDayForPeriod(from: Day, to: Day, nowDay: Day = today()): Day {
  return nowDay >= from && nowDay <= to ? nowDay : to;
}

/** Every live rating of a sphere inside [from, to]: clearing a period removes them all (#620). */
export function ratingsInPeriod(
  ratings: readonly SphereRatingLike[] | undefined,
  sphereId: string,
  from: Day,
  to: Day,
): SphereRatingLike[] {
  return (ratings ?? []).filter(
    (r) => !r.deletedAt && r.sphereId === sphereId && r.day >= from && r.day <= to,
  );
}

/** Latest live rating for a sphere inside [from, to], or null if unrated in that period. */
export function latestRatingInPeriod(
  ratings: readonly SphereRatingLike[] | undefined,
  sphereId: string,
  from: Day,
  to: Day,
): SphereRatingLike | null {
  let best: SphereRatingLike | null = null;
  for (const r of ratingsInPeriod(ratings, sphereId, from, to)) {
    if (!best || r.day > best.day) best = r;
  }
  return best;
}

/** Latest live rating for a sphere across all time, or null if never rated. */
export function latestRatingOverall(
  ratings: readonly SphereRatingLike[] | undefined,
  sphereId: string,
): SphereRatingLike | null {
  let best: SphereRatingLike | null = null;
  for (const r of ratings ?? []) {
    if (r.deletedAt || r.sphereId !== sphereId) continue;
    if (!best || r.day > best.day) best = r;
  }
  return best;
}

/** Live period note for a sphere in [from, to], or null. */
export function periodNoteFor(
  notes: readonly SpherePeriodNoteLike[] | undefined,
  sphereId: string,
  from: Day,
  to: Day,
): SpherePeriodNoteLike | null {
  const key = spherePeriodKey(from, to);
  return (
    (notes ?? []).find((n) => !n.deletedAt && n.sphereId === sphereId && n.periodKey === key) ??
    null
  );
}

/** Warm glow of a star: it grows and brightens with the rating. A rating of 0 is a ring, not a glow. */
const WARM = {
  frosted: { r: [20, 38], opacity: [0.48, 0.98] },
  atlas: { r: [16, 32], opacity: [0.42, 0.95] },
} as const;

export function warmGlow(
  value: number,
  theme: keyof typeof WARM,
): { r: number; opacity: number } | null {
  const k = Math.max(0, Math.min(10, value)) / 10;
  if (!k) return null;
  const at = ([from, to]: readonly [number, number]) => Number((from + (to - from) * k).toFixed(2));
  return { r: at(WARM[theme].r), opacity: at(WARM[theme].opacity) };
}

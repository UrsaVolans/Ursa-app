// Колесо баланса и «Звёзды» в шторке «Сфер» (Variant 2) — на настоящих данных недели.
// Сектор колеса — активные дни сферы за неделю (дело сделано, привычка отмечена или ≥ 15 минут,
// как balanceActiveDays), из 7. Пунктир поверх — самооценка сферы 1–10 «по ощущениям» (spheres.rating).
// «Звёзды»: чем дальше от центра — тем больше доля недели (balanceShares), размер — сколько сделано.
import { balanceActiveDays, type BalanceData, balanceShares } from "./balance";
import { type Day } from "./dates";

export type WheelSphere = {
  id: string;
  title: string;
  color: string;
  /** Самооценка 1–10; пусто — не оценивала */
  rating?: number | null;
};

export type WheelRow = WheelSphere & {
  /** Активные дни за неделю, 0…7 */
  days: number;
  /** Доля недели, % (время + штуки, как на «Сферах») */
  share: number;
  /** Минуты за неделю */
  minutes: number;
  /** Сделанные дела и отмеченные дни привычек */
  count: number;
};

export function wheelRows(
  spheres: readonly WheelSphere[],
  from: Day,
  to: Day,
  data: BalanceData,
): WheelRow[] {
  const shares = new Map(balanceShares(from, to, data).map((s) => [s.id, s]));
  return spheres.map((s) => {
    const sh = shares.get(s.id);
    return {
      ...s,
      days: balanceActiveDays(s.id, from, to, data).length,
      share: sh?.share ?? 0,
      minutes: Math.round(sh?.time ?? 0),
      count: Math.round((sh?.count ?? 0) * 10) / 10,
    };
  });
}

/** Среднее активных дней по сферам, с одним знаком: «4,3». */
export function wheelAverage(rows: readonly WheelRow[]): string {
  if (!rows.length) return "0";
  const avg = rows.reduce((a, r) => a + r.days, 0) / rows.length;
  return (Math.round(avg * 10) / 10).toString().replace(".", ",");
}

/** Средняя самооценка оценённых сфер, с одним знаком: «6,5»; никто не оценён — null. */
export function ratingAverage(rows: readonly WheelSphere[]): string | null {
  const rated = rows.map((r) => r.rating).filter((v): v is number => validRating(v));
  if (!rated.length) return null;
  const avg = rated.reduce((a, v) => a + v, 0) / rated.length;
  return (Math.round(avg * 10) / 10).toString().replace(".", ",");
}

/** Оценка годится в базу: целое 1–10. */
export function validRating(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 10;
}

/** Тап по уже выбранной оценке снимает её (null), по другой — ставит новую. */
export function nextRating(cur: number | null | undefined, tapped: number): number | null {
  return cur === tapped ? null : tapped;
}

const pt = (cx: number, r: number, a: number) =>
  `${(cx + r * Math.sin(a)).toFixed(2)} ${(cx - r * Math.cos(a)).toFixed(2)}`;

/** Сектор кольца от r0 до r1 между углами a0…a1 (радианы, 0 — вверх, по часовой). */
export function sectorPath(cx: number, r0: number, r1: number, a0: number, a1: number): string {
  const lg = a1 - a0 > Math.PI ? 1 : 0;
  return `M${pt(cx, r0, a0)}L${pt(cx, r1, a0)}A${r1} ${r1} 0 ${lg} 1 ${pt(cx, r1, a1)}L${pt(cx, r0, a1)}A${r0} ${r0} 0 ${lg} 0 ${pt(cx, r0, a0)}Z`;
}

/** Дуга по внешнему краю сектора. */
export function arcPath(cx: number, r: number, a0: number, a1: number): string {
  return `M${pt(cx, r, a0)}A${r} ${r} 0 0 1 ${pt(cx, r, a1)}`;
}

export type StarPoint = { id: string; a: number; r: number; x: number; y: number; size: number };

/** Звёзды: угол по порядку сфер, расстояние — доля относительно самой большой, размер — штуки. */
export function starPoints(rows: readonly WheelRow[], c = 100, R = 88): StarPoint[] {
  const n = rows.length || 1;
  const top = Math.max(1, ...rows.map((r) => r.share));
  return rows.map((row, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const r = 12 + ((R - 12) * row.share) / top;
    return {
      id: row.id,
      a,
      r,
      x: c + r * Math.cos(a),
      y: c + r * Math.sin(a),
      size: 3 + Math.min(6, row.count / 2),
    };
  });
}

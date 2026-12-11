// Автоперенос несделанного (#195). Образец: app/js/autoshift.js.
// Считается при открытии приложения в новый день (клиент), не кроном на сервере —
// как в прототипе и docs/data-schema.md: «при первом открытии в новый день».
import { type Day, diffDays } from "./dates";
import { isInactiveTask, type BoardProject } from "./today-board";

export type AutoshiftTask = {
  id: string;
  title: string;
  note: string;
  date: Day | null;
  dayPart: string;
  status: string;
  order: number | null;
  orderS: number | null;
  orderP: number | null;
  orderN: number | null;
  projectId: string | null;
  deletedAt: Date | string | null;
  firstPlannedDate: Day | null;
  carriedCount: number;
  nowDay: Day | null;
  doneAt: Date | string | null;
  rating: number | null;
  /** Повтор (#84): такие дела автоперенос не трогает — пропущенный раз гаснет на своём дне. */
  repeat?: unknown;
};

export type AutoshiftPatch = {
  id: string;
  date: Day | null;
  firstPlannedDate: Day | null;
  carriedCount: number;
  nowDay: Day | null;
  dayPart: string;
  /** Уехало в «когда-нибудь» (≥7 дней с первой плановой даты). */
  toSomeday: boolean;
};

/**
 * Открытые дела с прошедшей датой → на сегодня; неделя с первой плановой → без даты.
 * Дело из «Сейчас» сбрасывает nowDay и уходит в «Любое время».
 */
export function planAutoshift(
  tasks: readonly AutoshiftTask[],
  projects: ReadonlyMap<string, BoardProject>,
  today: Day,
): AutoshiftPatch[] {
  const out: AutoshiftPatch[] = [];
  for (const t of tasks) {
    if (t.deletedAt || t.status !== "open" || !t.date || t.date >= today) continue;
    if (t.repeat) continue;
    if (isInactiveTask(t, projects)) continue;

    const since = t.firstPlannedDate && t.firstPlannedDate <= t.date ? t.firstPlannedDate : t.date;
    const toSomeday = diffDays(since, today) >= 7;
    const clearNow = !!t.nowDay;

    out.push({
      id: t.id,
      date: toSomeday ? null : today,
      firstPlannedDate: since,
      carriedCount: (t.carriedCount || 0) + 1,
      nowDay: clearNow ? null : t.nowDay,
      dayPart: clearNow ? "any" : t.dayPart,
      toSomeday,
    });
  }
  return out;
}

/** Текст тоста после автопереноса — как в прототипе. */
export function autoshiftToast(patches: readonly AutoshiftPatch[]): string | null {
  const toToday = patches.filter((p) => !p.toSomeday).length;
  const toSome = patches.filter((p) => p.toSomeday).length;
  if (!toToday && !toSome) return null;
  return [
    toToday ? `Перенесено на сегодня: ${toToday}` : "",
    toSome ? `неделя переносов → в «когда-нибудь»: ${toSome}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

// Повтор дела (#84). Будущие разы не хранятся копиями: у дела правило (`repeat`), раз — по дате.
// Начало серии — дата дела (`date`). Сделанные разы — `repeatDone`, перенесённые — `repeatSkip`.
// Owner decisions (2026-12-02): simple repeats и «Настроить…» (каждые N, дни недели, число месяца,
// конец — никогда / до даты / N раз); пропущенный раз гаснет и не переносится; правка меняет
// только будущие разы — прошлые и сделанные остаются как были.
import { addDays, type Day, diffDays, weekday, weekStart } from "./dates";

export type RepeatUnit = "day" | "week" | "month" | "year";

export type RepeatRule = {
  unit: RepeatUnit;
  /** Каждые N дней / недель / месяцев / лет. */
  every: number;
  /** Для недели: 0 = пн … 6 = вс. Пусто — день недели начала. */
  weekdays?: number[] | null;
  /**
   * Для месяца: число 1–31; в коротком месяце — последний день. Пусто — число начала.
   * Для года — то же число в месяце начала (#327: серия с 29.02 после правки остаётся на 29-м).
   */
  monthDay?: number | null;
  /** Конец: до этой даты включительно. */
  until?: Day | null;
  /** Конец: столько раз. */
  count?: number | null;
};

/** Дело, как его видит повтор. */
export type RepeatTask = {
  date: Day | null;
  repeat?: RepeatRule | null;
  repeatDone?: readonly Day[] | null;
  repeatSkip?: readonly Day[] | null;
};

export const REPEAT_MAX_EVERY = 99;
export const REPEAT_MAX_COUNT = 999;
// Дальше этого не ищем раз — защита от правила, у которого разов нет вовсе.
const MAX_SCAN_DAYS = 366 * 120;

export const WEEKDAYS_SHORT = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"] as const;

const ymd = (d: Day) => ({ y: +d.slice(0, 4), m: +d.slice(5, 7), dom: +d.slice(8, 10) });
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Правило в порядке: целые в своих пределах, дни недели без повторов и по порядку. */
export function cleanRule(rule: RepeatRule): RepeatRule {
  const every = Math.min(REPEAT_MAX_EVERY, Math.max(1, Math.round(rule.every || 1)));
  const out: RepeatRule = { unit: rule.unit, every };
  if (rule.unit === "week" && rule.weekdays?.length) {
    out.weekdays = [...new Set(rule.weekdays.filter((d) => d >= 0 && d <= 6))].sort();
  }
  if ((rule.unit === "month" || rule.unit === "year") && rule.monthDay) {
    out.monthDay = Math.min(31, Math.max(1, Math.round(rule.monthDay)));
  }
  if (rule.until) out.until = rule.until;
  else if (rule.count) out.count = Math.min(REPEAT_MAX_COUNT, Math.max(1, Math.round(rule.count)));
  return out;
}

/** Попадает ли день в расписание (без учёта конца серии). start — начало серии. */
export function onSchedule(rule: RepeatRule, start: Day, day: Day): boolean {
  if (day < start) return false;
  const every = Math.max(1, rule.every || 1);
  switch (rule.unit) {
    case "day":
      return diffDays(start, day) % every === 0;
    case "week": {
      const days = rule.weekdays?.length ? rule.weekdays : [weekday(start)];
      if (!days.includes(weekday(day))) return false;
      return (diffDays(weekStart(start), weekStart(day)) / 7) % every === 0;
    }
    case "month": {
      const s = ymd(start);
      const d = ymd(day);
      if (((d.y - s.y) * 12 + (d.m - s.m)) % every !== 0) return false;
      return d.dom === Math.min(rule.monthDay || s.dom, daysInMonth(d.y, d.m));
    }
    case "year": {
      const s = ymd(start);
      const d = ymd(day);
      if ((d.y - s.y) % every !== 0 || d.m !== s.m) return false;
      return d.dom === Math.min(rule.monthDay || s.dom, daysInMonth(d.y, d.m));
    }
  }
}

const lastCache = new Map<string, Day | null>();

/** Последний раз серии; null — серия без конца. Если разов нет вовсе — день до начала. */
export function lastOccurrence(rule: RepeatRule, start: Day): Day | null {
  if (!rule.until && !rule.count) return null;
  const key = `${JSON.stringify(rule)}@${start}`;
  const hit = lastCache.get(key);
  if (hit !== undefined) return hit;

  let last = addDays(start, -1);
  if (rule.until) {
    for (let d = rule.until; d >= start; d = addDays(d, -1)) {
      if (onSchedule(rule, start, d)) {
        last = d;
        break;
      }
    }
  } else {
    let left = rule.count!;
    for (let i = 0, d = start; i < MAX_SCAN_DAYS && left > 0; i++, d = addDays(d, 1)) {
      if (onSchedule(rule, start, d)) {
        last = d;
        left--;
      }
    }
  }
  if (lastCache.size > 500) lastCache.clear();
  lastCache.set(key, last);
  return last;
}

/** Есть ли раз серии в этот день — с учётом конца, но без учёта переносов. */
export function occursOn(rule: RepeatRule, start: Day, day: Day): boolean {
  if (!onSchedule(rule, start, day)) return false;
  const last = lastOccurrence(rule, start);
  return last === null || day <= last;
}

/** Разы серии в днях from…to (включительно). */
export function occurrencesBetween(rule: RepeatRule, start: Day, from: Day, to: Day): Day[] {
  const last = lastOccurrence(rule, start);
  const end = last !== null && last < to ? last : to;
  const out: Day[] = [];
  for (let d = from < start ? start : from; d <= end; d = addDays(d, 1)) {
    if (onSchedule(rule, start, d)) out.push(d);
  }
  return out;
}

/** Первый раз серии не раньше дня from; null — больше разов нет. */
export function nextOccurrence(rule: RepeatRule, start: Day, from: Day): Day | null {
  const last = lastOccurrence(rule, start);
  let d = from < start ? start : from;
  for (let i = 0; i < MAX_SCAN_DAYS; i++, d = addDays(d, 1)) {
    if (last !== null && d > last) return null;
    if (onSchedule(rule, start, d)) return d;
  }
  return null;
}

/**
 * Раз серии для списков без выбранного дня — проект и «Входящие» (#334): сегодняшний,
 * а если сегодня раза нет — ближайший впереди; впереди пусто — последний (серия дошла
 * до конца). Перенесённые разы пропускаются. null — разов нет вовсе.
 */
export function currentOccurrence(task: RepeatTask, today: Day): Day | null {
  if (!task.repeat || !task.date) return null;
  const skip = new Set(task.repeatSkip ?? []);
  let day = nextOccurrence(task.repeat, task.date, today);
  while (day && skip.has(day)) day = nextOccurrence(task.repeat, task.date, addDays(day, 1));
  if (day) return day;
  const last = lastOccurrence(task.repeat, task.date);
  if (last === null) return null;
  for (let d = last; d >= task.date; d = addDays(d, -1)) {
    if (onSchedule(task.repeat, task.date, d) && !skip.has(d)) return d;
  }
  return null;
}

/**
 * Снять «сделано» с серии в «Завершено» (#334). Серия, которую правило ещё не закончило
 * (или чей последний раз — сегодня и позже), открывается снова, а отметка последнего раза
 * снимается. null — серия целиком в прошлом: это история, её не трогаем.
 */
export function reopenedSeries(task: RepeatTask, today: Day): { repeatDone: Day[] } | null {
  if (!task.repeat || !task.date) return null;
  const last = lastOccurrence(task.repeat, task.date);
  if (last !== null && last < today) return null;
  return { repeatDone: (task.repeatDone ?? []).filter((d) => d !== last) };
}

/** Показывать ли дело с повтором в этот день: раз есть и его не перенесли. */
export function repeatShownOn(task: RepeatTask, day: Day): boolean {
  if (!task.repeat || !task.date) return false;
  if (task.repeatSkip?.includes(day)) return false;
  return occursOn(task.repeat, task.date, day);
}

export type RepeatState = "done" | "missed" | "open";

/** Раз в этот день: сделан, пропущен (прошёл и не сделан — гаснет) или впереди. */
export function repeatStateOn(task: RepeatTask, day: Day, today: Day): RepeatState {
  if (task.repeatDone?.includes(day)) return "done";
  return day < today ? "missed" : "open";
}

/** Отметить раз сделанным или снять отметку. Список — по порядку, без повторов. */
export function toggleDay(days: readonly Day[] | null | undefined, day: Day): Day[] {
  const list = new Set(days ?? []);
  if (list.has(day)) list.delete(day);
  else list.add(day);
  return [...list].sort();
}

/**
 * Серия кончилась: последний раз уже прошёл или отмечен. Такая серия — «сделано» целиком,
 * чтобы не висеть открытым делом во «Входящих» и в проекте. Серия без конца не кончается.
 */
export function seriesOver(task: RepeatTask, today: Day): boolean {
  if (!task.repeat || !task.date) return false;
  const last = lastOccurrence(task.repeat, task.date);
  return last !== null && (last < today || !!task.repeatDone?.includes(last));
}

/**
 * Статус серии после правки «на месте» (#84): кончилась по новому правилу — сделана,
 * иначе открыта. Правка названия у кончившейся серии не открывает её снова,
 * а продлённая серия (последний раз впереди) — открывается. Повтор сняли — по старому правилу.
 */
export function editedSeriesState<T>(
  task: RepeatTask & { doneAt: T | null },
  rule: RepeatRule | null,
  today: Day,
  now: T,
): { status: "open" | "done"; doneAt: T | null } {
  const over = seriesOver({ ...task, repeat: rule ?? task.repeat }, today);
  return over ? { status: "done", doneAt: task.doneAt ?? now } : { status: "open", doneAt: null };
}

// ---------- Подписи ----------

const MONTHS_GEN = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

/** «1 января» — для конца серии. */
export function dayMonthLabel(day: Day): string {
  const d = ymd(day);
  return `${d.dom} ${MONTHS_GEN[d.m - 1]}`;
}

function plural(n: number, one: string, few: string, many: string): string {
  const n10 = n % 10;
  const n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}

/** «Каждый день», «Каждые 3 дня», «Каждую неделю: пн, ср, пт», «Каждый месяц, 15 числа»… */
export function repeatLabel(rule: RepeatRule, start: Day | null): string {
  const n = Math.max(1, rule.every || 1);
  let text: string;
  switch (rule.unit) {
    case "day":
      text = n === 1 ? "Каждый день" : `Каждые ${n} ${plural(n, "день", "дня", "дней")}`;
      break;
    case "week": {
      text = n === 1 ? "Каждую неделю" : `Каждые ${n} ${plural(n, "неделю", "недели", "недель")}`;
      const days = rule.weekdays?.length ? rule.weekdays : start ? [weekday(start)] : [];
      if (days.length) text += `: ${days.map((d) => WEEKDAYS_SHORT[d]).join(", ")}`;
      break;
    }
    case "month": {
      text = n === 1 ? "Каждый месяц" : `Каждые ${n} ${plural(n, "месяц", "месяца", "месяцев")}`;
      const dom = rule.monthDay || (start ? ymd(start).dom : 0);
      if (dom) text += `, ${dom} числа`;
      break;
    }
    case "year":
      text = n === 1 ? "Каждый год" : `Каждые ${n} ${plural(n, "год", "года", "лет")}`;
      if (start) {
        const dom = rule.monthDay || ymd(start).dom;
        text += `, ${dom} ${MONTHS_GEN[ymd(start).m - 1]}`;
      }
      break;
  }
  if (rule.until) text += ` · до ${dayMonthLabel(rule.until)}`;
  else if (rule.count) text += ` · ${rule.count} ${plural(rule.count, "раз", "раза", "раз")}`;
  return text;
}

// ---------- Простые повторы шторки ----------

export const REPEAT_PRESETS = [
  ["none", "Без повтора"],
  ["day", "Каждый день"],
  ["week", "Каждую неделю"],
  ["month", "Каждый месяц"],
  ["year", "Каждый год"],
] as const;

export type RepeatPreset = (typeof REPEAT_PRESETS)[number][0];

/** Простой повтор «как в этот день»: неделя — этот день недели, месяц — это число. */
export function presetRule(preset: RepeatPreset, day: Day): RepeatRule | null {
  switch (preset) {
    case "none":
      return null;
    case "day":
      return { unit: "day", every: 1 };
    case "week":
      return { unit: "week", every: 1, weekdays: [weekday(day)] };
    case "month":
      return { unit: "month", every: 1, monthDay: ymd(day).dom };
    case "year":
      return { unit: "year", every: 1 };
  }
}

/** Какой простой повтор у правила; null — настроенный (каждые N, несколько дней, конец…). */
export function presetOf(
  rule: RepeatRule | null | undefined,
  start: Day | null,
): RepeatPreset | null {
  if (!rule) return "none";
  if (rule.every !== 1 || rule.until || rule.count) return null;
  if (rule.unit === "week") {
    const days = rule.weekdays?.length ? rule.weekdays : start ? [weekday(start)] : [];
    return days.length === 1 ? "week" : null;
  }
  return rule.unit;
}

export const sameRule = (a: RepeatRule | null | undefined, b: RepeatRule | null | undefined) =>
  JSON.stringify(a ? cleanRule(a) : null) === JSON.stringify(b ? cleanRule(b) : null);

/**
 * Дату дела поменяли после выбора повтора (#336): простой «Каждую неделю» / «Каждый месяц»
 * «как в этот день» переезжает на новый день. Настроенное правило не трогаем.
 */
export function retargetRule(
  rule: RepeatRule | null,
  from: Day | null,
  to: Day | null,
): RepeatRule | null {
  if (!rule || !from || !to || from === to) return rule;
  const p = presetOf(rule, from);
  if (p !== "week" && p !== "month") return rule;
  return sameRule(rule, presetRule(p, from)) ? presetRule(p, to) : rule;
}

// ---------- Правка серии ----------

export type RepeatSeries = RepeatTask & { repeat: RepeatRule; date: Day };

/**
 * С какого дня правка серии действует: с сегодняшнего раза, а если его уже отметили,
 * перенесли или записали на него время — с завтрашнего (он остаётся как был).
 */
export function editFromDay(task: RepeatTask, today: Day, todayTouched: boolean): Day {
  const touched =
    todayTouched || !!task.repeatDone?.includes(today) || !!task.repeatSkip?.includes(today);
  return touched ? addDays(today, 1) : today;
}

export type RepeatEditPlan =
  /** Прошлых разов нет (или будущих) — правим само дело. */
  | { kind: "inPlace" }
  /**
   * Прошлое остаётся у старого дела (его серия кончается накануне from), будущее —
   * у нового: с этой датой, правилом и отметками с from и дальше.
   */
  | {
      kind: "split";
      from: Day;
      old: { repeat: RepeatRule; repeatDone: Day[]; repeatSkip: Day[] };
      next: {
        date: Day;
        repeat: RepeatRule | null;
        repeatDone: Day[];
        repeatSkip: Day[];
      };
    };

/**
 * Как сохранить правку дела с повтором. rule — правило после правки (null — «Без повтора»).
 * Неизменное правило продолжает ту же серию (тот же шаг «каждые N»); новое — начинается с from.
 */
export function planRepeatEdit(
  task: RepeatSeries,
  rule: RepeatRule | null,
  from: Day,
): RepeatEditPlan {
  const old = task.repeat;
  const hasPast = occurrencesBetween(old, task.date, task.date, addDays(from, -1)).length > 0;
  const upcoming = nextOccurrence(old, task.date, from);
  const before = (d: Day) => d < from;
  // Серия кончилась, а правило новое (#327): прошлые разы остаются со старым правилом,
  // новое — отдельной серией с сегодняшнего раза, иначе прошлое сдвинулось бы.
  if (hasPast && !upcoming && rule && !sameRule(rule, old)) {
    return {
      kind: "split",
      from,
      old: {
        repeat: cleanRule(old),
        repeatDone: (task.repeatDone ?? []).filter(before),
        repeatSkip: (task.repeatSkip ?? []).filter(before),
      },
      next: { date: from, repeat: cleanRule(rule), repeatDone: [], repeatSkip: [] },
    };
  }
  if (!hasPast || !upcoming) return { kind: "inPlace" };

  const ended = cleanRule({ ...old, until: addDays(from, -1), count: null });

  let next: RepeatRule | null;
  let date: Day;
  if (rule && sameRule(rule, old)) {
    // Та же серия дальше: начало — ближайший раз, «N раз» — сколько осталось.
    date = upcoming;
    next = cleanRule(old);
    // Исходное число начала — явно (#327): у ближайшего раза оно может быть «урезано»
    // (28.02 вместо 29.02, 30-е вместо 31-го), и новая серия осталась бы на урезанном.
    if ((old.unit === "month" || old.unit === "year") && !old.monthDay) {
      next = { ...next, monthDay: ymd(task.date).dom };
    }
    if (old.count) {
      const done = occurrencesBetween(old, task.date, task.date, addDays(from, -1)).length;
      next = { ...next, count: Math.max(1, old.count - done) };
    }
  } else if (rule) {
    date = from;
    next = cleanRule(rule);
  } else {
    // Без повтора: остаётся одно дело — на ближайший раз.
    date = upcoming;
    next = null;
  }

  return {
    kind: "split",
    from,
    old: {
      repeat: ended,
      repeatDone: (task.repeatDone ?? []).filter(before),
      repeatSkip: (task.repeatSkip ?? []).filter(before),
    },
    next: {
      date,
      repeat: next,
      repeatDone: next ? (task.repeatDone ?? []).filter((d) => !before(d)) : [],
      repeatSkip: next ? (task.repeatSkip ?? []).filter((d) => !before(d)) : [],
    },
  };
}

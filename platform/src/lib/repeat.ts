// Task recurrence (#84). Future occurrences are not stored as copies: tasks store a rule (`repeat`),
// keyed per day. Series starts on `date`; done days live in `repeatDone`, moved days in `repeatSkip`.
// Simple repeats plus "Custom" (every N, weekdays, month day, end: never / until date / N times);
// missed occurrences stay on their day; editing updates future occurrences while keeping past history.
import { addDays, type Day, diffDays, weekday, weekStart } from "./dates";
import { dayMonth, WEEKDAYS_LONG, WEEKDAYS_SHORT } from "./format";

export type RepeatUnit = "day" | "week" | "month" | "year";

export type RepeatRule = {
  unit: RepeatUnit;
  /** Every N days / weeks / months / years. */
  every: number;
  /** For weekly repeat: 0 = Mon … 6 = Sun; defaults to start weekday when empty. */
  weekdays?: number[] | null;
  /**
   * For monthly repeat: day 1–31 (clamps to month length); defaults to start day when empty.
   * For yearly repeat: target day within start month (#327: Feb 29 series stays on 29th across edits).
   */
  monthDay?: number | null;
  /** End condition: last inclusive day. */
  until?: Day | null;
  /** End condition: maximum occurrence count. */
  count?: number | null;
};

/** Task shape used by repeat logic. */
export type RepeatTask = {
  date: Day | null;
  repeat?: RepeatRule | null;
  repeatDone?: readonly Day[] | null;
  repeatSkip?: readonly Day[] | null;
};

export const REPEAT_MAX_EVERY = 99;
export const REPEAT_MAX_COUNT = 999;
// Hard search bound to guard against rules that produce no occurrences.
const MAX_SCAN_DAYS = 366 * 120;

const ymd = (d: Day) => ({ y: +d.slice(0, 4), m: +d.slice(5, 7), dom: +d.slice(8, 10) });
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Validate repeat rule: bounds, unique sorted weekdays, valid end. */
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

/** Whether day falls on schedule (ignoring series end); start is series start. */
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

/** Last occurrence day of series; null if endless, or day before start if zero occurrences. */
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

/** Whether the series has an occurrence on day (respecting end, ignoring skips). */
export function occursOn(rule: RepeatRule, start: Day, day: Day): boolean {
  if (!onSchedule(rule, start, day)) return false;
  const last = lastOccurrence(rule, start);
  return last === null || day <= last;
}

/** Series occurrences within days from…to inclusive. */
export function occurrencesBetween(rule: RepeatRule, start: Day, from: Day, to: Day): Day[] {
  const last = lastOccurrence(rule, start);
  const end = last !== null && last < to ? last : to;
  const out: Day[] = [];
  for (let d = from < start ? start : from; d <= end; d = addDays(d, 1)) {
    if (onSchedule(rule, start, d)) out.push(d);
  }
  return out;
}

/** First occurrence not earlier than from; null if none remain. */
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
 * Representative occurrence for day-less lists (Project and Inbox, #334): today if active,
 * otherwise nearest future occurrence, otherwise last occurrence when series has ended.
 * Skipped occurrences are passed over; returns null if zero occurrences exist.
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
 * Reopen a series when unmarking "done" from the finished tasks (#334). Series still active under
 * its rule (or whose last occurrence is today or later) reopens and clears the last mark.
 * Returns null if the entire series lies in the past (history stays intact).
 */
export function reopenedSeries(task: RepeatTask, today: Day): { repeatDone: Day[] } | null {
  if (!task.repeat || !task.date) return null;
  const last = lastOccurrence(task.repeat, task.date);
  if (last !== null && last < today) return null;
  return { repeatDone: (task.repeatDone ?? []).filter((d) => d !== last) };
}

/** Whether repeating task should render on day (scheduled and not skipped). */
export function repeatShownOn(task: RepeatTask, day: Day): boolean {
  if (!task.repeat || !task.date) return false;
  if (task.repeatSkip?.includes(day)) return false;
  return occursOn(task.repeat, task.date, day);
}

/** Whether the occurrence of the day is marked. */
export const repeatDoneOn = (task: RepeatTask, day: Day): boolean =>
  task.repeatDone?.includes(day) ?? false;

/** Mark or unmark an occurrence; keeps list sorted without duplicates. */
export function toggleDay(days: readonly Day[] | null | undefined, day: Day): Day[] {
  const list = new Set(days ?? []);
  if (list.has(day)) list.delete(day);
  else list.add(day);
  return [...list].sort();
}

/**
 * Whether series has finished: last occurrence is past or marked. Marked "done" overall so
 * it does not stay open in Inbox or Project. Endless series never finishes.
 */
export function seriesOver(task: RepeatTask, today: Day): boolean {
  if (!task.repeat || !task.date) return false;
  const last = lastOccurrence(task.repeat, task.date);
  return last !== null && (last < today || !!task.repeatDone?.includes(last));
}

/**
 * Series status after an in-place edit (#84): done if finished under new rule, else open.
 * Renaming a finished series keeps it done; extending its rule reopens it. Clearing repeat
 * falls back to the previous rule state.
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

// ---------- Labels ----------

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

/** "Every day", "Every Saturday", "Every 2 weeks · Sat, Sun", "Every month · day 19"… */
export function repeatLabel(rule: RepeatRule, start: Day | null): string {
  const n = Math.max(1, rule.every || 1);
  const each = (one: string, many: string) =>
    `Every ${n === 1 ? "" : `${n} `}${plural(n, one, many)}`;
  let text: string;
  switch (rule.unit) {
    case "day":
      text = each("day", "days");
      break;
    case "week": {
      const days = rule.weekdays?.length ? rule.weekdays : start ? [weekday(start)] : [];
      if (n === 1 && days.length === 1) text = `Every ${WEEKDAYS_LONG[days[0]!]}`;
      else {
        text = each("week", "weeks");
        if (days.length) text += ` · ${days.map((d) => WEEKDAYS_SHORT[d]).join(", ")}`;
      }
      break;
    }
    case "month": {
      text = each("month", "months");
      const dom = rule.monthDay || (start ? ymd(start).dom : 0);
      if (dom) text += ` · day ${dom}`;
      break;
    }
    case "year":
      text = each("year", "years");
      // The day of the rule, not of the start: 29 Feb stays 29 Feb (#327)
      if (start) {
        const dom = String(rule.monthDay || ymd(start).dom).padStart(2, "0");
        text += ` · ${dayMonth(`${start.slice(0, 8)}${dom}`)}`;
      }
      break;
  }
  if (rule.until) text += ` · until ${dayMonth(rule.until)}`;
  else if (rule.count) text += ` · ${rule.count} ${plural(rule.count, "time", "times")}`;
  return text;
}

// ---------- Sheet simple repeat presets ----------

export const REPEAT_PRESETS = ["none", "day", "week", "month", "year"] as const;

export type RepeatPreset = (typeof REPEAT_PRESETS)[number];

/** Name of a preset for the date of the task: "Every Saturday", "Every month · day 19". */
export function presetLabel(preset: RepeatPreset, day: Day): string {
  const rule = presetRule(preset, day);
  return rule ? repeatLabel(rule, day) : "No repeat";
}

/** Simple "as on this day" preset rule: weekly uses weekday, monthly uses day of month. */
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

/** Extract simple preset key from a rule; null if customized (every N, multiple weekdays, end…). */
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
 * Task date changed after picking repeat (#336): simple weekly / monthly "as on this day"
 * presets retarget to the new day. Customized rules are left untouched.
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

/**
 * The same rule after its occurrence moves from one day to another for the whole series: the
 * weekday or the day of the month follows, an end date never falls before the new day.
 */
export function movedRule(rule: RepeatRule, start: Day, from: Day, to: Day): RepeatRule {
  if (from === to) return cleanRule(rule);
  const next: RepeatRule = { ...rule };
  if (rule.unit === "week") {
    const days = rule.weekdays?.length ? rule.weekdays : [weekday(start)];
    next.weekdays = [...days.filter((d) => d !== weekday(from)), weekday(to)];
  } else if (rule.unit === "month" || rule.unit === "year") {
    next.monthDay = ymd(to).dom;
  }
  if (rule.until && rule.until < to) next.until = to;
  return cleanRule(next);
}

/** Next live occurrence after `day`, passing over skipped ones; null when the series ends. */
export function occurrenceAfter(task: RepeatTask, day: Day): Day | null {
  if (!task.repeat || !task.date) return null;
  let next = nextOccurrence(task.repeat, task.date, addDays(day, 1));
  while (next && task.repeatSkip?.includes(next)) {
    next = nextOccurrence(task.repeat, task.date, addDays(next, 1));
  }
  return next;
}

// ---------- Series editing ----------

export type RepeatSeries = RepeatTask & { repeat: RepeatRule; date: Day };

/**
 * First day affected by a series edit: today's occurrence unless already marked, skipped,
 * or logged time — in which case tomorrow (preserving today as-is).
 */
export function editFromDay(task: RepeatTask, today: Day, todayTouched: boolean): Day {
  const touched =
    todayTouched || !!task.repeatDone?.includes(today) || !!task.repeatSkip?.includes(today);
  return touched ? addDays(today, 1) : today;
}

/**
 * Whether an edit of the occurrence on `day` needs the "Only this time / This and future"
 * question (#619): the day is a live occurrence and the series has others besides it.
 */
export function asksEditScope(task: RepeatSeries, day: Day): boolean {
  if (!repeatShownOn(task, day)) return false;
  return (
    nextOccurrence(task.repeat, task.date, addDays(day, 1)) !== null ||
    occurrencesBetween(task.repeat, task.date, task.date, addDays(day, -1)).length > 0
  );
}

/** Series part that goes on after an edit. */
export type SeriesPart = {
  date: Day;
  repeat: RepeatRule | null;
  repeatDone: Day[];
  repeatSkip: Day[];
};

export type RepeatEditPlan =
  /** No past (or no future) occurrences — edit the task directly; `moved` when its day changes. */
  | { kind: "inPlace"; moved?: SeriesPart }
  /**
   * Past stays on the old task (series ends the day before `from`), while future moves to
   * a new task starting at this date, rule, and marks from `from` onward.
   */
  | {
      kind: "split";
      from: Day;
      old: { repeat: RepeatRule; repeatDone: Day[]; repeatSkip: Day[] };
      next: SeriesPart;
    };

/**
 * Plan how to save an edited repeating task. `rule` is the updated rule (null = no repeat).
 * An unchanged rule continues the same series (keeping "every N" cadence); a changed rule starts at
 * `from`. `to` is the new day of the occurrence of `from`: the series goes on from there.
 */
export function planRepeatEdit(
  task: RepeatSeries,
  rule: RepeatRule | null,
  from: Day,
  to: Day = from,
): RepeatEditPlan {
  const old = task.repeat;
  const moved = to !== from;
  const same = !!rule && sameRule(rule, old);
  const past = occurrencesBetween(old, task.date, task.date, addDays(from, -1)).length;
  const upcoming = nextOccurrence(old, task.date, from);
  const before = (d: Day) => d < from;
  // Previous series had ended while a new rule was added (#327): keep past occurrences on old rule,
  // start new rule as its own series from today so past history never shifts.
  if (past && !upcoming && rule && !same) {
    return {
      kind: "split",
      from,
      old: {
        repeat: cleanRule(old),
        repeatDone: (task.repeatDone ?? []).filter(before),
        repeatSkip: (task.repeatSkip ?? []).filter(before),
      },
      next: { date: to, repeat: cleanRule(rule), repeatDone: [], repeatSkip: [] },
    };
  }
  if (!moved && (!past || !upcoming)) return { kind: "inPlace" };

  let next: RepeatRule | null;
  let date: Day;
  if (rule && same) {
    // Continuing same series: starts at nearest occurrence, remaining count reflects what is left.
    date = moved ? to : upcoming!;
    next = cleanRule(old);
    // Carry original anchor day explicitly (#327): the nearest occurrence may be clamped
    // (Feb 28 vs 29, 30th vs 31st), which would otherwise lock the new series to the clamped day.
    if ((old.unit === "month" || old.unit === "year") && !old.monthDay) {
      next = { ...next, monthDay: ymd(task.date).dom };
    }
    if (old.count) next = { ...next, count: Math.max(1, old.count - past) };
    if (moved) next = movedRule(next, task.date, from, to);
  } else if (rule) {
    date = to;
    next = cleanRule(rule);
  } else {
    // No repeat: single task remains on the nearest occurrence.
    date = moved ? to : upcoming!;
    next = null;
  }

  // Marks from `from` on go with the series; the mark of a moved day moves with it. Days between
  // an earlier new day and the old one already belong to the past part.
  const rest = (days: readonly Day[] | null | undefined) =>
    (days ?? []).filter((d) => !before(d)).map((d) => (d === from ? to : d));
  const between =
    next && to < from ? occurrencesBetween(next, date, addDays(to, 1), addDays(from, -1)) : [];
  const part: SeriesPart = {
    date,
    repeat: next,
    repeatDone: next ? [...new Set(rest(task.repeatDone))].sort() : [],
    repeatSkip: next
      ? [
          ...new Set([...rest(task.repeatSkip).filter((d) => !moved || d !== to), ...between]),
        ].sort()
      : [],
  };

  if (!past) return { kind: "inPlace", moved: part };
  return {
    kind: "split",
    from,
    old: {
      repeat: cleanRule({ ...old, until: addDays(from, -1), count: null }),
      repeatDone: (task.repeatDone ?? []).filter(before),
      repeatSkip: (task.repeatSkip ?? []).filter(before),
    },
    next: part,
  };
}

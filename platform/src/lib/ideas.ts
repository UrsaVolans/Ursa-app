// Ideas (#625): what waits in the Idea catcher, what has grown into something else, and the one old
// idea a day that is shown again. Ideas are not tasks: nothing here reaches Today or Inbox.
import type { Draft } from "~/data/collections";
import { addDays, type Day, dayOf, monthOf } from "./dates";
import { MONTHS } from "./format";
import { quickTaskLines, splitQuickText } from "./quick-add";

/** What an idea may grow into. */
export const GROWN_KINDS = ["task", "project", "habit", "note"] as const;
export type GrownKind = (typeof GROWN_KINDS)[number];

export type IdeaLike = {
  id: string;
  day: Day;
  text: string;
  grownKind: GrownKind | null;
  grownId: string | null;
  keptDay: Day | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  deletedAt: Date | string | null;
};

/** An idea is shown again once it is this old, and as long after it was kept. */
export const REMEMBER_AFTER_DAYS = 30;

const stamp = (v: Date | string) => new Date(v).getTime();

export const isWaiting = (idea: IdeaLike) => !idea.deletedAt && !idea.grownId;

/** The newest day first; within a day the last caught first. */
export function byNewest(a: IdeaLike, b: IdeaLike): number {
  return b.day.localeCompare(a.day) || stamp(b.createdAt) - stamp(a.createdAt);
}

/** Waiting ideas by the month they were caught in, the newest first. */
export function ideaMonths<T extends IdeaLike>(
  ideas: readonly T[],
): { month: string; ideas: T[] }[] {
  const months = new Map<string, T[]>();
  for (const idea of ideas.filter(isWaiting).sort(byNewest)) {
    const month = monthOf(idea.day);
    const list = months.get(month);
    if (list) list.push(idea);
    else months.set(month, [idea]);
  }
  return [...months].map(([month, list]) => ({ month, ideas: list }));
}

/** Heading of a month: "December" and "2026" beside it. */
export function ideaMonthHeading(month: string): { name: string; year: string } {
  const [year = "", m = ""] = month.split("-");
  return { name: MONTHS[Number(m) - 1] ?? "", year };
}

export const grownIdeas = <T extends IdeaLike>(ideas: readonly T[]): T[] =>
  ideas.filter((i) => !i.deletedAt && i.grownId).sort(byNewest);

/** A number that depends on the day and the idea only: the same choice on every device. */
function lot(day: Day, id: string): number {
  let h = 0x811c9dc5;
  for (const c of `${day}:${id}`) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  // The last characters must change the whole number, not only its low bits
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * "Remember this?": one idea a day out of those older than a month. The choice is made among the
 * ideas as they were in the morning, so that an answer to it, or a change of another idea, does not
 * bring the next one before tomorrow.
 */
export function rememberedIdea<T extends IdeaLike>(ideas: readonly T[], today: Day): T | null {
  const before = addDays(today, -REMEMBER_AFTER_DAYS);
  const chosen = ideas
    .filter(
      (i) =>
        i.day <= before &&
        (!i.keptDay || i.keptDay === today || i.keptDay <= before) &&
        (!i.deletedAt || dayOf(i.deletedAt) === today) &&
        (!i.grownId || dayOf(i.updatedAt) === today),
    )
    .reduce<T | null>((a, b) => (a && lot(today, a.id) <= lot(today, b.id) ? a : b), null);
  return chosen && isWaiting(chosen) && chosen.keptDay !== today ? chosen : null;
}

/**
 * New ideas out of the text of Quick add: one, or one for each line. The first line comes last, so
 * that it stands at the top of the list when they are saved one after another.
 */
export function quickIdeaDrafts({
  text,
  splitLines,
  makeId,
  day,
}: {
  text: string;
  splitLines: boolean;
  makeId: () => string;
  day: Day;
}): Draft<"ideas">[] {
  const lines = quickTaskLines(text);
  const texts = splitLines && lines.length > 1 ? lines.reverse() : [text.trim()];
  return texts.map((t) => ({ id: makeId(), day, text: t }));
}

/** Longest name of a project. */
export const PROJECT_TITLE_MAX = 80;

/**
 * What "New project" is filled in with: the first line is the name and the rest the vision. A first
 * line longer than a name is cut after a whole word, and then the vision keeps the whole text.
 */
export function ideaProjectText(text: string): { title: string; vision: string } {
  const { title, note } = splitQuickText(text);
  if (title.length <= PROJECT_TITLE_MAX) return { title, vision: note };
  const cut = title.slice(0, PROJECT_TITLE_MAX + 1);
  const end = cut.search(/\s\S*$/);
  return {
    title: title.slice(0, end > 0 ? end : PROJECT_TITLE_MAX).trim(),
    vision: text.trim(),
  };
}

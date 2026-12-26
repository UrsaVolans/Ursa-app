// Search over the whole application (#476): tasks, habits, projects, ideas, project and day notes.
// Every word must be found somewhere in the entry, in any order; case and accents do not matter.
import type { Day } from "./dates";

export const SEARCH_KINDS = [
  "tasks",
  "habits",
  "projects",
  "ideas",
  "projectNotes",
  "dayLogs",
] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];
export const SEARCH_TITLES: Record<SearchKind, string> = {
  tasks: "Tasks",
  habits: "Habits",
  projects: "Projects",
  ideas: "Ideas",
  projectNotes: "Project notes",
  dayLogs: "Day notes",
};
/** Shortest text that is searched for. */
export const SEARCH_MIN = 2;
/** Results of a section before `Show all`. */
export const SEARCH_FIRST = 5;

export type SearchEntry = {
  kind: SearchKind;
  id: string;
  /** Name of the entry; a note has none and shows the place of the match in its text */
  title: string;
  text: string;
  /** Stands after the current ones: done, archived, closed */
  past: boolean;
  day: Day | null;
};
export type SearchHit = SearchEntry & {
  /** Part of the text around the match, when the match is not in the title */
  snippet: string;
};

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export const searchWords = (query: string): string[] => {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return words.join("").length < SEARCH_MIN ? [] : words;
};

const SNIPPET_BEFORE = 30;
const SNIPPET_LENGTH = 160;

/** The text in one line, from a few words before the first match. */
export function snippetOf(text: string, words: readonly string[]): string {
  const line = text.replace(/\s+/g, " ").trim();
  // Position in the original of every character of the text without accents
  let bare = "";
  const at: number[] = [];
  let i = 0;
  for (const char of line) {
    for (const c of plain(char)) {
      bare += c;
      at.push(i);
    }
    i += char.length;
  }
  const found = words.map((w) => bare.indexOf(w)).filter((n) => n >= 0);
  const first = found.length ? at[Math.min(...found)]! : 0;
  let from = 0;
  if (first > SNIPPET_BEFORE) {
    const space = line.indexOf(" ", first - SNIPPET_BEFORE);
    from = space >= 0 && space < first ? space + 1 : first;
  }
  const to = from + SNIPPET_LENGTH;
  return `${from ? "…" : ""}${line.slice(from, to)}${to < line.length ? "…" : ""}`;
}

/** 0: the title begins with the query, 1: all words in the title, 2: some only in the text. */
function rank(entry: SearchEntry, words: readonly string[]): number | null {
  const title = plain(entry.title);
  const all = `${title}\n${plain(entry.text)}`;
  if (!words.every((w) => all.includes(w))) return null;
  if (!words.every((w) => title.includes(w))) return 2;
  return title.startsWith(words[0]!) ? 0 : 1;
}

/** Sections with results, in a fixed order; in each the current entries first, then the newest. */
export function search(
  entries: readonly SearchEntry[],
  query: string,
): { kind: SearchKind; hits: SearchHit[] }[] {
  const words = searchWords(query);
  if (!words.length) return [];
  const found = entries.flatMap((entry) => {
    const place = rank(entry, words);
    return place === null ? [] : [{ entry, place }];
  });
  found.sort(
    (a, b) =>
      Number(a.entry.past) - Number(b.entry.past) ||
      a.place - b.place ||
      (b.entry.day ?? "").localeCompare(a.entry.day ?? ""),
  );
  return SEARCH_KINDS.map((kind) => ({
    kind,
    hits: found
      .filter((f) => f.entry.kind === kind)
      .map(({ entry, place }) => ({
        ...entry,
        snippet: place === 2 || !entry.title ? snippetOf(entry.text, words) : "",
      })),
  })).filter((s) => s.hits.length);
}

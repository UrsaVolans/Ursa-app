import { describe, expect, test } from "bun:test";
import { search, type SearchEntry, searchWords, snippetOf } from "./search";

const entry = (id: string, fields: Partial<SearchEntry> = {}): SearchEntry => ({
  kind: "tasks",
  id,
  title: "",
  text: "",
  past: false,
  day: null,
  ...fields,
});
const ids = (entries: SearchEntry[], query: string) =>
  search(entries, query).flatMap((s) => s.hits.map((h) => h.id));

describe("search", () => {
  test("one letter finds nothing", () => {
    expect(searchWords(" a ")).toEqual([]);
    expect(ids([entry("a", { title: "a dummy" })], "a")).toEqual([]);
  });

  test("every word is needed, in any order, over the title and the text", () => {
    const list = [
      entry("both", { title: "Buy wool", text: "for the blue coat" }),
      entry("one", { title: "Buy bread" }),
    ];
    expect(ids(list, "coat buy")).toEqual(["both"]);
  });

  test("case and accents do not matter", () => {
    const list = [entry("fi", { title: "Käsityöt" }), entry("ru", { title: "Ёлка и свёрла" })];
    expect(ids(list, "KASITYO")).toEqual(["fi"]);
    expect(ids(list, "елка сверла")).toEqual(["ru"]);
  });

  test("current entries first, then the beginning of the title, then the newest", () => {
    const list = [
      entry("done", { title: "Yarn", past: true }),
      entry("text", { title: "Shop", text: "yarn" }),
      entry("inside", { title: "Sort yarn" }),
      entry("old", { title: "Yarn", day: "2026-01-01" }),
      entry("new", { title: "Yarn", day: "2026-12-01" }),
    ];
    expect(ids(list, "yarn")).toEqual(["new", "old", "inside", "text", "done"]);
  });

  test("sections stand in a fixed order, empty ones are left out", () => {
    const list = [
      entry("n", { kind: "dayLogs", text: "yarn" }),
      entry("p", { kind: "projects", title: "Yarn" }),
    ];
    expect(search(list, "yarn").map((s) => s.kind)).toEqual(["projects", "dayLogs"]);
  });

  test("a match in the title needs no part of the text", () => {
    const [section] = search([entry("a", { title: "Yarn", text: "yarn too" })], "yarn");
    expect(section!.hits[0]!.snippet).toBe("");
  });
});

describe("part of the text", () => {
  test("a short text stays whole, in one line", () => {
    expect(snippetOf("Ask about\nthe yarn", ["yarn"])).toBe("Ask about the yarn");
  });
  test("a long one begins a few words before the match", () => {
    const text = `${"dummy ".repeat(20)}the Käsityöt shop ${"more ".repeat(60)}`;
    const part = snippetOf(text, ["kasityot"]);
    expect(part.startsWith("…dummy")).toBe(true);
    expect(part.endsWith("…")).toBe(true);
    expect(part.indexOf("Käsityöt")).toBeLessThan(40);
  });
});

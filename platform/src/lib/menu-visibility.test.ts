import { describe, expect, test } from "bun:test";
import {
  MENU_HIDDEN_KEY,
  parseHiddenMenu,
  readHiddenMenu,
  toggleHiddenMenuId,
  writeHiddenMenu,
} from "./menu-visibility";

function memoryStore() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

describe("menu-visibility (study 139)", () => {
  test("parses valid hidden ids and ignores unknown or malformed input", () => {
    expect(parseHiddenMenu('["pets","medicine","bogus","pets"]')).toEqual(["pets", "medicine"]);
    expect(parseHiddenMenu("not json")).toEqual([]);
    expect(parseHiddenMenu(null)).toEqual([]);
  });

  test("toggles items cleanly and persists to storage", () => {
    const store = memoryStore();
    const hidden = toggleHiddenMenuId([], "pets");
    expect(hidden).toEqual(["pets"]);
    writeHiddenMenu(hidden, store);
    expect(readHiddenMenu(store)).toEqual(["pets"]);

    const restored = toggleHiddenMenuId(hidden, "pets");
    expect(restored).toEqual([]);
    writeHiddenMenu(restored, store);
    expect(store.getItem(MENU_HIDDEN_KEY)).toBeNull();
  });
});

import { describe, expect, test } from "bun:test";
import {
  curMode,
  makeGroupMode,
  parseGroupMode,
  readLocalGroupMode,
  writeLocalGroupMode,
} from "./group-mode";

describe("режим группировки", () => {
  test("parseGroupMode — только известный ключ и день", () => {
    expect(parseGroupMode(null)).toBeNull();
    expect(parseGroupMode({ m: "nope", day: "2026-12-08", at: "x" })).toBeNull();
    expect(parseGroupMode({ m: "now", day: "08.12", at: "x" })).toBeNull();
    expect(parseGroupMode({ m: "now", day: "2026-12-08", at: "2026-12-08T10:00:00.000Z" })).toEqual(
      {
        m: "now",
        day: "2026-12-08",
        at: "2026-12-08T10:00:00.000Z",
      },
    );
  });

  test("curMode — свежий побеждает; чужой день → parts", () => {
    const older = makeGroupMode("spheres", "2026-12-08");
    older.at = "2026-12-08T08:00:00.000Z";
    const newer = makeGroupMode("projects", "2026-12-08");
    newer.at = "2026-12-08T12:00:00.000Z";
    expect(curMode(older, newer, "2026-12-08")).toBe("projects");
    expect(curMode(newer, older, "2026-12-08")).toBe("projects");
    expect(curMode(newer, null, "2026-12-09")).toBe("parts");
    expect(curMode(null, null, "2026-12-08")).toBe("parts");
  });

  test("localStorage read/write", () => {
    const mem = new Map<string, string>();
    const store = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
      removeItem: (k: string) => {
        mem.delete(k);
      },
    };
    const v = makeGroupMode("now", "2026-12-08");
    writeLocalGroupMode(v, store);
    expect(readLocalGroupMode(store)).toEqual(v);
  });
});

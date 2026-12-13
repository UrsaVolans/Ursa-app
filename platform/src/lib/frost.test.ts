import { expect, test } from "bun:test";
import { frostFromSearch } from "./frost";

test("флаг фроста из адреса", () => {
  expect(frostFromSearch("?frost=1")).toBe(true);
  expect(frostFromSearch("?frost=on")).toBe(true);
  expect(frostFromSearch("?frost")).toBe(true);
  expect(frostFromSearch("?frost=0")).toBe(false);
  expect(frostFromSearch("?frost=off")).toBe(false);
  expect(frostFromSearch("")).toBe(null);
  expect(frostFromSearch("?x=1")).toBe(null);
  expect(frostFromSearch("?frost=maybe")).toBe(null);
});

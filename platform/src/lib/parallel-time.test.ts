import { describe, expect, test } from "bun:test";
import {
  cleanSegments,
  parallelMinutes,
  segmentsAfterEdit,
  type TimeSegment,
} from "./parallel-time";

const M = 60_000;
const seg = (from: number, to: number): TimeSegment => [from * M, to * M];

describe("parallel task time (#618)", () => {
  test("40 min of baking inside an hour of knitting: 40 min in parallel", () => {
    expect(parallelMinutes([{ segments: [seg(0, 60)] }, { segments: [seg(10, 50)] }])).toEqual({
      overlapMin: 40,
      extraMin: 40,
    });
  });

  test("pauses and touching stretches do not overlap; entries without stretches are skipped", () => {
    expect(
      parallelMinutes([
        { segments: [seg(0, 10), seg(20, 30)] },
        { segments: [seg(10, 20)] },
        { segments: null },
        {},
      ]),
    ).toEqual({ overlapMin: 0, extraMin: 0 });
  });

  test("three tasks at once: overlap counts once, the excess counts twice", () => {
    const segments = [seg(0, 30)];
    expect(parallelMinutes([{ segments }, { segments }, { segments }])).toEqual({
      overlapMin: 30,
      extraMin: 60,
    });
  });

  test("manual edits keep stretches while they fit into the minutes", () => {
    expect(segmentsAfterEdit([seg(0, 30)], 45)).toEqual([seg(0, 30)]);
    expect(segmentsAfterEdit([[0, 30.4 * M]], 30)).toHaveLength(1);
    expect(segmentsAfterEdit([seg(0, 30)], 20)).toBeNull();
    expect(segmentsAfterEdit(null, 20)).toBeNull();
  });

  test("broken stretches are dropped", () => {
    expect(cleanSegments([[1, 2], [3, 3], [5, 4], ["1", 2], [1]])).toEqual([[1, 2]]);
    expect(cleanSegments("x")).toBeNull();
    expect(cleanSegments([])).toBeNull();
  });
});

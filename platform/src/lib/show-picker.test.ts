import { describe, expect, test } from "bun:test";
import { openDatePicker } from "./show-picker";

describe("openDatePicker (#94)", () => {
  test("зовёт showPicker, если есть", () => {
    let called = 0;
    const input = {
      showPicker: () => {
        called += 1;
      },
      focus: () => {},
      click: () => {},
    } as unknown as HTMLInputElement;
    openDatePicker(input);
    expect(called).toBe(1);
  });

  test("без showPicker — focus и click", () => {
    let focus = 0;
    let click = 0;
    const input = {
      focus: () => {
        focus += 1;
      },
      click: () => {
        click += 1;
      },
    } as unknown as HTMLInputElement;
    openDatePicker(input);
    expect(focus).toBe(1);
    expect(click).toBe(1);
  });

  test("null — ничего", () => {
    expect(() => openDatePicker(null)).not.toThrow();
  });
});

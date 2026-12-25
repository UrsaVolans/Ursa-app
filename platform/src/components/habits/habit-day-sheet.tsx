// One day of a habit: "Done / Not done", or the amount with "−" and "+". Opened from the calendar of
// a habit, and by a tap on the amount on Today and in a project. Every tap is saved at once.
// Target: docs/design-reference.md, "Habit page", Day sheet. Look: styles/habits.css.
import { Dialog } from "radix-ui";
import { useState } from "react";
import { habitTint } from "~/components/habits/habit-tile";
import { Icon } from "~/components/icons/icon";
import { Button } from "~/components/ui/button";
import { SheetFrame } from "~/components/ui/sheet";
import { type Day, today } from "~/lib/dates";
import { dayFull, fmtNum } from "~/lib/format";
import {
  addStep,
  habitGoalText,
  type HabitMarkRecord,
  habitMarkOf,
  habitPlanOn,
  type HabitRecord,
  habitUnit,
  markPatch,
} from "~/lib/habits";

export type HabitDayTarget = { habit: HabitRecord; day: Day } | null;

type Marks = ReadonlyMap<string, HabitMarkRecord>;
type Save = (habitId: string, day: Day, patch: { value: number; slip: boolean }) => void;

/** One tap changes a time by this many minutes, a count by one. */
const MINUTES = 5;

export function HabitDaySheet({
  target,
  marks,
  onSave,
  onOpenChange,
}: {
  target: HabitDayTarget;
  marks: Marks;
  onSave: Save;
  onOpenChange: (open: boolean) => void;
}) {
  // The content stays while the sheet slides away
  const [shown, setShown] = useState(target);
  if (target && target !== shown) setShown(target);
  const close = () => onOpenChange(false);
  const now = today();

  return (
    <SheetFrame open={target !== null} onOpenChange={onOpenChange}>
      {shown ? (
        <div data-slot="hday" data-tint="" style={habitTint(shown.habit.color)}>
          <Dialog.Title asChild>
            <h3 data-slot="sheet-title">{dayFull(shown.day)}</h3>
          </Dialog.Title>
          {shown.day > now ? null : (
            <p data-slot="hday-note">{shown.day === now ? "Today" : "Changing a past day"}</p>
          )}
          <DayMark
            key={`${shown.habit.id}_${shown.day}`}
            habit={habitPlanOn(shown.habit, shown.day)}
            day={shown.day}
            marks={marks}
            onSave={onSave}
            onDone={close}
          />
        </div>
      ) : null}
    </SheetFrame>
  );
}

function DayMark({
  habit,
  day,
  marks,
  onSave,
  onDone,
}: {
  /** With the plan of the day */
  habit: HabitRecord;
  day: Day;
  marks: Marks;
  onSave: Save;
  onDone: () => void;
}) {
  const mark = habitMarkOf(marks, habit.id, day);
  const value = mark?.value ?? 0;
  const goal = habit.goal || 1;
  // What is typed is saved when the field is left
  const [typed, setTyped] = useState<string | null>(null);
  const put = (next: number) => {
    setTyped(null);
    if (next !== value || !mark) onSave(habit.id, day, markPatch(habit, next));
  };

  if (habit.kind === "yesno") {
    const pick = (next: number) => {
      put(next);
      onDone();
    };
    return (
      <div data-slot="hday-pair">
        <button type="button" aria-pressed={value >= goal} onClick={() => pick(goal)}>
          Done
        </button>
        <button type="button" aria-pressed={!!mark && value < goal} onClick={() => pick(0)}>
          Not done
        </button>
      </div>
    );
  }

  const limit = habit.dir === "quit";
  const step = habit.kind === "time" ? MINUTES : 1;
  const text = typed ?? fmtNum(value);
  const commit = () => {
    if (typed === null) return;
    const next = Number(typed.replace(",", "."));
    if (typed.trim() && Number.isFinite(next) && next >= 0) put(next);
    else setTyped(null);
  };

  return (
    <>
      <div data-slot="hday-step">
        <button
          type="button"
          aria-label="Less"
          disabled={value <= 0}
          onClick={() => put(addStep(value, -step))}
        >
          <Icon name="minus" size={20} stroke={1.9} />
        </button>
        <label data-kept={(limit ? value <= goal : value >= goal) ? "" : undefined}>
          <input
            type="text"
            inputMode="decimal"
            maxLength={6}
            aria-label="Amount"
            value={text}
            style={{ width: `${Math.max(1, text.length)}ch` }}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setTyped(e.target.value.replace(/[^\d.,]/g, ""))}
            onBlur={commit}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
          <span> / {fmtNum(goal)}</span>
        </label>
        <button type="button" aria-label="More" onClick={() => put(addStep(value, step))}>
          <Icon name="plus" size={20} stroke={1.9} />
        </button>
      </div>
      <p data-slot="hday-unit">
        {limit ? habitGoalText(habit).replace("At", "at") : habitUnit(habit)}
      </p>
      <Button
        onClick={() => {
          commit();
          onDone();
        }}
      >
        Done
      </Button>
    </>
  );
}

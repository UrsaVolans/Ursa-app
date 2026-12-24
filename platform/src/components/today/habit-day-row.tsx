// Row of a habit in the list of a day (docs/design-reference.md, Today): a square for yes/no,
// "− 3/6 +" for a count, "12 / 20 min" with the timer for time, and seven dots of the week.
import type { ReactNode } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import { RowTimerButton, useTimedMinutes } from "~/components/shell/timer";
import { popOnce } from "~/components/today/task-row";
import { WeekDots } from "~/components/today/week-dots";
import { type Day, today } from "~/lib/dates";
import { fmtNum } from "~/lib/format";
import { habitAmount, habitDone, type HabitMarkRecord, habitSlip, habitValue } from "~/lib/habits";
import { type BoardHabit, habitRecord } from "~/lib/today-board";
import { cn } from "~/lib/utils";

export function HabitDayRow({
  habit,
  day,
  marks,
  end,
  onOpen,
  onTap,
  onStep,
  onOpenMark,
}: {
  habit: BoardHabit;
  day: Day;
  marks: ReadonlyMap<string, HabitMarkRecord>;
  /** Stands at the right edge in place of the timer button */
  end?: ReactNode;
  onOpen: () => void;
  /** Yes/no: the mark itself */
  onTap: () => void;
  /** Count and amount: one unit less or more */
  onStep: (delta: 1 | -1) => void;
  /** The exact amount */
  onOpenMark: () => void;
}) {
  const kind = habit.habitKind;
  const limit = habit.dir === "quit";
  const slip = limit && habitSlip(marks, habit.id, day);
  const met = !limit && habitDone(habitRecord(habit), day, marks);
  const isToday = day === today();
  const timed = useTimedMinutes("habit", habit.id);
  const live = isToday ? timed : null;
  const title = habit.title.trim() || "Untitled";
  const value = habitValue(marks, habit.id, day);
  const amount = habitAmount(habitRecord(habit), day, marks);
  const icon = (size: number) =>
    habit.icon ? (
      <PickIcon name={habit.icon} size={size} stroke={1.55} />
    ) : (
      <Icon name="repeat" size={size} stroke={1.55} />
    );

  return (
    <div
      data-slot="twrap"
      data-habit={kind}
      data-id={habit.id}
      data-slip={slip ? "" : undefined}
      className={cn(met && "met")}
      style={{ ["--hc" as string]: habit.color }}
    >
      {kind === "yesno" ? (
        <HabitSquare habit={habit} on={limit ? slip : met} onTap={onTap} />
      ) : (
        <span data-slot="habit-ic" aria-hidden="true">
          {icon(22)}
        </span>
      )}
      <div data-slot="tbody" onClick={onOpen}>
        <button type="button" data-slot="tt">
          <span>{title}</span>
        </button>
        <span data-slot="habit-week">
          {kind === "yesno" ? icon(17) : null}
          <WeekDots habit={habit} day={day} marks={marks} />
        </span>
      </div>
      {kind === "count" || kind === "amount" ? (
        <span data-slot="habit-step" role="group" aria-label={`Progress of “${title}”`}>
          <button
            type="button"
            aria-label="One less"
            disabled={value <= 0}
            onClick={() => onStep(-1)}
          >
            <Icon name="minus" size={17} stroke={1.6} />
          </button>
          <HabitValue text={amount} onOpen={onOpenMark} />
          <button type="button" aria-label="One more" onClick={() => onStep(1)}>
            <Icon name="plus" size={17} stroke={1.6} />
          </button>
        </span>
      ) : null}
      {kind === "time" ? (
        <HabitValue
          text={
            live === null ? `${amount} min` : `${fmtNum(value + live)} / ${fmtNum(habit.goal || 0)}`
          }
          onOpen={onOpenMark}
        />
      ) : null}
      {kind === "time" && !limit && isToday && (live !== null || (!met && end === undefined)) ? (
        <RowTimerButton
          item={{
            kind: "habit",
            id: habit.id,
            title,
            color: habit.color,
            day,
            leftMin: Math.max(1, habit.goal - value),
          }}
        />
      ) : (
        end
      )}
    </div>
  );
}

/** Progress of the day; a tap opens the exact amount. */
function HabitValue({ text, onOpen }: { text: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      data-slot="habit-value"
      aria-label={`${text}, enter the exact amount`}
      onClick={onOpen}
    >
      {text}
    </button>
  );
}

/** Square of a yes/no habit; for a limit it marks a slip. */
function HabitSquare({ habit, on, onTap }: { habit: BoardHabit; on: boolean; onTap: () => void }) {
  const limit = habit.dir === "quit";
  return (
    <button
      type="button"
      data-slot="habit-box"
      aria-label={limit ? (on ? "Clear slip" : "Mark slip") : on ? "Clear mark" : "Mark done"}
      aria-pressed={on}
      onClick={(e) => {
        if (!on) popOnce(e.currentTarget);
        onTap();
      }}
    >
      <i aria-hidden="true">{on ? <Icon name="check" size={13} stroke={2.4} /> : null}</i>
    </button>
  );
}

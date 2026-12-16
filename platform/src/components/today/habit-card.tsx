// Habit card on Today — matches habitCard() in prototype (11.2).
import { useCallback, useRef } from "react";
import { Icon } from "~/components/icons/icon";
import { RowTimerButton } from "~/components/shell/timer";
import { Card } from "~/components/ui/card";
import { useTapOrHold } from "~/components/today/use-tap-or-hold";
import type { Day } from "~/lib/dates";
import { today } from "~/lib/dates";
import { fmtNum } from "~/lib/format";
import { streakShort } from "~/lib/row-info";
import {
  habitCount,
  habitCounted,
  habitDayPercent,
  habitStreak,
  habitDone,
  habitSlip,
  habitSegmentFills,
  habitStep,
  habitValue,
  habitWeek,
  type HabitMarkRecord,
} from "~/lib/habits";
import type { BoardHabit, BoardProject } from "~/lib/today-board";
import { cn } from "~/lib/utils";

export function HabitCard({
  habit,
  day,
  marks,
  project,
  onOpen,
  onTap,
  onMinus,
  onOpenMark,
}: {
  habit: BoardHabit;
  day: Day;
  marks: ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[];
  project?: BoardProject;
  onOpen: () => void;
  onTap: () => void;
  onMinus: (step: number) => void;
  onOpenMark: () => void;
}) {
  const done = habit.dir !== "quit" && habitDone(habitAsDone(habit), day, marks);
  const slip = habit.dir === "quit" && habitSlip(marks, habit.id, day);
  const step = habitStep({ kind: habit.habitKind, step: habit.step });
  const value = habitValue(marks, habit.id, day);
  const counted = habitCounted({ kind: habit.habitKind });
  const showStepper = habit.habitKind === "count" || habit.habitKind === "amount";
  const showMinus = !showStepper && counted && step > 0 && value > 0;
  const canDecrement = step > 0 && value > 0;
  const segments = habitSegmentFills(
    { kind: habit.habitKind, goal: habit.goal, step: habit.step },
    value,
  );
  const countText = habitCount(
    {
      id: habit.id,
      kind: habit.habitKind,
      dir: habit.dir,
      goal: habit.goal,
      unit: habit.unit,
    },
    day,
    marks,
  );
  const todayDay = today();
  const week = habitWeek(day);
  const streak = streakShort(habitStreak(habitAsFull(habit), marks, todayDay).current, habit.dir);
  const valRef = useRef<HTMLButtonElement>(null);
  const tap = useCallback(() => onTap(), [onTap]);
  const hold = useCallback(() => onOpenMark(), [onOpenMark]);
  useTapOrHold(valRef, tap, counted ? hold : null);

  const aria =
    (habit.dir === "quit" && !counted
      ? slip
        ? "Clear slip"
        : "Mark slip"
      : done && habit.habitKind === "yesno"
        ? "Clear mark"
        : "Mark") +
    ": " +
    countText;

  return (
    <div data-slot="twrap" data-id={habit.id} className={cn(done && "done")}>
      <Card
        kind="task"
        data-habit=""
        data-id={habit.id}
        className={cn(
          "habit-card flex cursor-pointer flex-wrap items-center gap-sp-6 px-sp-7 py-sp-4",
          done && "is-done",
          slip && "is-slip",
        )}
        style={{ borderColor: habit.color, ["--hc" as string]: habit.color }}
        onClick={onOpen}
      >
        <span data-slot="hic" aria-hidden="true">
          <Icon name="repeat" size={13} stroke={2.4} />
        </span>
        <button
          type="button"
          data-slot="tbody"
          className="min-w-0 flex-1 gap-sp-2"
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
        >
          <span data-slot="tt">{habit.title.trim() || "Untitled"}</span>
          {project && !project.deletedAt ? (
            <span data-slot="meta">{project.title.trim() || "Untitled"}</span>
          ) : null}
          {streak ? <span data-slot="tinfo">{streak}</span> : null}
        </button>
        {habit.habitKind === "time" && habit.dir !== "quit" && !done && day === todayDay ? (
          <RowTimerButton
            item={{
              kind: "habit",
              id: habit.id,
              title: habit.title.trim(),
              color: habit.color,
              day: todayDay,
              leftMin: Math.max(1, habit.goal - value),
            }}
          />
        ) : null}
        <span data-slot="hright">
          {showMinus ? (
            <button
              type="button"
              data-slot="hminus"
              aria-label={adjustLabel(habit, step, "Remove")}
              onClick={(e) => {
                e.stopPropagation();
                onMinus(step);
              }}
            >
              <i>
                <Icon name="minus" size={14} stroke={2.2} />
              </i>
            </button>
          ) : null}
          <button
            ref={valRef}
            type="button"
            data-slot="hval"
            aria-label={aria}
            aria-pressed={done || slip}
            onClick={(e) => e.stopPropagation()}
          >
            <span data-slot="hcount">{countText}</span>
          </button>
          {showStepper ? (
            <span data-slot="hstep" role="group" aria-label="Adjust progress">
              <button
                type="button"
                data-slot="hminus"
                aria-label={adjustLabel(habit, step, "Remove")}
                disabled={!canDecrement}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!canDecrement) return;
                  onMinus(step);
                }}
              >
                <Icon name="minus" size={16} stroke={2.2} />
              </button>
              <span data-slot="hstep-bar" aria-hidden="true" />
              <button
                type="button"
                data-slot="hplus"
                aria-label={adjustLabel(habit, step, "Add")}
                onClick={(e) => {
                  e.stopPropagation();
                  onTap();
                }}
              >
                <Icon name="plus" size={16} stroke={2.2} />
              </button>
            </span>
          ) : null}
        </span>
        {segments ? (
          <span data-slot="hsegs" aria-hidden="true">
            {segments.map((fill, i) => (
              <i key={i}>
                {fill > 0 ? (
                  <b
                    style={{
                      width: `${Math.round(fill * 1000) / 10}%`,
                      background: slip ? "var(--late)" : "var(--hc)",
                    }}
                  />
                ) : null}
              </i>
            ))}
          </span>
        ) : null}
        <span
          data-slot="hweek"
          aria-label="Weekday progress"
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
        >
          {week.map((d) => {
            const p = habitDayPercent(habitAsFull(habit), d, marks, todayDay);
            return (
              <span
                key={d}
                data-slot="hday"
                data-d={d}
                className={cn(
                  p === null && "is-off",
                  d === day && "is-sel",
                  d === todayDay && "is-today",
                )}
              >
                <i
                  style={{
                    width: `${p || 0}%`,
                    background:
                      habit.dir === "quit" && habitSlip(marks, habit.id, d)
                        ? "var(--late)"
                        : habit.color,
                  }}
                />
              </span>
            );
          })}
        </span>
      </Card>
    </div>
  );
}

function adjustLabel(habit: BoardHabit, step: number, verb: "Add" | "Remove"): string {
  if (step <= 0) return verb === "Add" ? "Enter a value" : "Lower the value";
  if (habit.habitKind === "count" && step === 1) {
    return verb === "Add" ? "Add one time" : "Remove one time";
  }
  const unit = habit.habitKind === "time" ? " min" : habit.unit ? ` ${habit.unit}` : "";
  return `${verb} ${fmtNum(step)}${unit}`;
}

function habitAsDone(h: BoardHabit) {
  return { id: h.id, dir: h.dir, goal: h.goal, kind: h.habitKind };
}

function habitAsFull(h: BoardHabit) {
  return {
    id: h.id,
    title: h.title,
    kind: h.habitKind,
    dir: h.dir,
    goal: h.goal,
    unit: h.unit,
    step: h.step,
    weekdays: h.weekdays,
    dayPart: h.dayPart,
    color: h.color,
    sphereIds: h.sphereIds,
    projectId: h.projectId,
    archived: h.archived,
    order: h.order,
    nowDay: h.nowDay,
    startDate: h.startDate,
    endDate: h.endDate,
    createdAt: h.createdAt,
    updatedAt: h.updatedAt,
    deletedAt: h.deletedAt,
  };
}

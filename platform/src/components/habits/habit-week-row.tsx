// A habit with the dots of this week, in a project and on the sphere screen: the mark of today, the
// name and seven dots. Look: styles/project-screen.css, sphere-screen.css.
import { useNavigate } from "@tanstack/react-router";
import { Icon, PickIcon } from "~/components/icons/icon";
import type { HabitDayTarget } from "~/components/habits/habit-day-sheet";
import { HabitSquare } from "~/components/today/habit-day-row";
import { WeekDots } from "~/components/today/week-dots";
import { useTodayActions } from "~/data/use-today-board";
import type { Day } from "~/lib/dates";
import { fmtNum } from "~/lib/format";
import { habitDone, habitValue, type HabitMarkRecord } from "~/lib/habits";
import { habitRecord, type toBoardHabit } from "~/lib/today-board";

export function HabitWeekRow({
  habit: h,
  day,
  marks,
  onAmount,
  withValue,
}: {
  habit: ReturnType<typeof toBoardHabit> & { off: boolean };
  /** Today */
  day: Day;
  marks: ReadonlyMap<string, HabitMarkRecord>;
  /** A count or time habit: open the sheet of the day */
  onAmount: (target: HabitDayTarget) => void;
  /** "4/10" or "4/10 min" before the dots */
  withValue?: boolean;
}) {
  const actions = useTodayActions(day);
  const navigate = useNavigate();
  const title = h.title.trim() || "Untitled";
  const record = habitRecord(h);
  const met = habitDone(record, day, marks);
  return (
    <div data-slot="pj-habit" data-id={h.id} style={{ ["--hc" as string]: h.color }}>
      {h.habitKind === "yesno" ? (
        <HabitSquare on={met} off={h.off} onTap={() => actions.tapHabit(h, marks)} />
      ) : (
        <button
          type="button"
          data-slot="pj-habit-amount"
          data-met={met ? "" : undefined}
          disabled={h.off}
          aria-label={`Enter the amount of “${title}”`}
          onClick={() => onAmount({ habit: record, day })}
        >
          {h.icon ? (
            <PickIcon name={h.icon} size={22} stroke={1.55} />
          ) : (
            <Icon name="repeat" size={22} stroke={1.55} />
          )}
        </button>
      )}
      <button
        type="button"
        data-slot="pj-habit-open"
        onClick={() => void navigate({ to: "/habits/$habitId", params: { habitId: h.id } })}
      >
        <span>{title}</span>
        {withValue && h.habitKind !== "yesno" ? (
          <span data-slot="pj-habit-value">
            {fmtNum(habitValue(marks, h.id, day))}/{fmtNum(record.goal || 0)}
            {h.habitKind === "time" ? " min" : ""}
          </span>
        ) : null}
        <WeekDots habit={record} day={day} marks={marks} />
      </button>
    </div>
  );
}

// Seven dots of a week, Monday first: how a habit went (docs/design-reference.md, Today).
import { type Day, today } from "~/lib/dates";
import { type HabitMarkRecord, type HabitRecord, habitWeekDots } from "~/lib/habits";

export function WeekDots({
  habit,
  day,
  marks,
}: {
  habit: HabitRecord;
  day: Day;
  marks: ReadonlyMap<string, HabitMarkRecord>;
}) {
  const now = today();
  const week = habitWeekDots(habit, day, marks, now);
  const done = week.filter((d) => d.dot === "done").length;
  return (
    <span data-slot="week-dots" role="img" aria-label={`${done} of 7 days this week`}>
      {week.map((d) => (
        <i
          key={d.day}
          data-day={d.day}
          data-dot={d.dot}
          data-today={d.day === now ? "" : undefined}
        />
      ))}
    </span>
  );
}

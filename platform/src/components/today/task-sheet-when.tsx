// Date, repeat rule and part of day in the task sheet (#655). The heading of the date is the date
// itself; "Date" opens the month in place. State lives in task-sheet.tsx.
import type { ReactNode } from "react";
import { Icon } from "~/components/icons/icon";
import { MonthPicker } from "~/components/today/month-picker";
import { Segmented } from "~/components/ui/segmented";
import { addDays, type Day } from "~/lib/dates";
import { repeatLabel, type RepeatRule } from "~/lib/repeat";
import { dateHeading, PART_KEYS, PART_NAMES, whenKeyOf } from "~/lib/task-sheet";
import type { PartKey } from "~/lib/today-board";

/** Group of the task sheet: a rule above, a heading with an optional link, the control. */
export function SheetGroup({
  name,
  title,
  link,
  children,
}: {
  /** Name for screen readers when the heading says more, as the date does */
  name?: string;
  title: ReactNode;
  link?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section data-slot="ts-group" aria-label={name}>
      <h4>
        <span>{title}</span>
        {link}
      </h4>
      {children}
    </section>
  );
}

export function DateGroup({
  date,
  now,
  repeat,
  repeatStart,
  monthOpen,
  onDate,
  onMonth,
  onRows,
  onRepeat,
}: {
  date: Day | null;
  now: Day;
  repeat: RepeatRule | null;
  /** Anchor day for the repeat label. */
  repeatStart: Day;
  /** The month is open under the control */
  monthOpen: boolean;
  onDate: (date: Day) => void;
  onMonth: () => void;
  onRows: (rows: number) => void;
  onRepeat: () => void;
}) {
  return (
    <SheetGroup name="Date" title={dateHeading(date, now)}>
      <Segmented
        label="Date"
        value={whenKeyOf(date, now)}
        options={[
          { value: "today", label: "Today" },
          { value: "tomorrow", label: "Tomorrow" },
          {
            value: "date",
            label: (
              <>
                <Icon name="calendar" size={15} stroke={1.55} />
                Date
              </>
            ),
          },
        ]}
        onChange={(key) => {
          if (key === "date") onMonth();
          else onDate(key === "today" ? now : addDays(now, 1));
        }}
      />
      {repeat ? (
        <button
          type="button"
          data-slot="ts-repeat"
          aria-label={`Repeat: ${repeatLabel(repeat, repeatStart)}`}
          onClick={onRepeat}
        >
          <Icon name="repeat" size={16} stroke={1.55} />
          <span className="truncate">{repeatLabel(repeat, repeatStart)}</span>
          <span aria-hidden="true">›</span>
        </button>
      ) : null}
      {monthOpen ? <MonthPicker value={date} start={now} onPick={onDate} onRows={onRows} /> : null}
    </SheetGroup>
  );
}

export function PartGroup({ part, onPart }: { part: PartKey; onPart: (part: PartKey) => void }) {
  return (
    <SheetGroup title="Part of day">
      <Segmented
        label="Part of day"
        value={part}
        options={PART_KEYS.map((k) => ({ value: k, label: PART_NAMES[k] }))}
        onChange={onPart}
        className="[&>button]:px-0 [&>button]:whitespace-nowrap"
      />
    </SheetGroup>
  );
}

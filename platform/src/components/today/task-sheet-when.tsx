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

/** Part of day; the last segment is the time (#665), which chooses the part by itself. */
export function PartGroup({
  part,
  time,
  onPart,
  onTime,
}: {
  part: PartKey;
  /** HH:MM */
  time: string | null;
  /** Any part, also the current one, takes the place of the time */
  onPart: (part: PartKey) => void;
  onTime: (time: string) => void;
}) {
  return (
    <SheetGroup name="Part of day" title={time ? `${PART_NAMES[part]} · ${time}` : "Part of day"}>
      <Segmented
        label="Part of day"
        value={time ? null : part}
        options={PART_KEYS.map((k) => ({ value: k, label: PART_NAMES[k] }))}
        onChange={onPart}
        last={<TimeSegment time={time} onTime={onTime} onClear={() => onPart(part)} />}
        className="[&>button]:px-0 [&>button]:whitespace-nowrap"
      />
    </SheetGroup>
  );
}

/** The time field lies unseen over the segment, so that the tap itself opens the picker of the phone. */
function TimeSegment({
  time,
  onTime,
  onClear,
}: {
  time: string | null;
  onTime: (time: string) => void;
  onClear: () => void;
}) {
  return (
    <label
      data-slot="ts-at"
      data-on={time ? "" : undefined}
      className="relative flex flex-1 items-center justify-center rounded-thumb text-ui text-ink2 data-on:font-medium data-on:text-seg-ink"
    >
      <span aria-hidden="true">{time ?? <Icon name="clock" size={16} stroke={1.55} />}</span>
      <input
        type="time"
        aria-label="Time"
        value={time ?? ""}
        onChange={(e) => (e.target.value ? onTime(e.target.value.slice(0, 5)) : onClear())}
        onClick={(e) => {
          // On a computer a click only focuses the field
          try {
            e.currentTarget.showPicker?.();
          } catch {
            /* Not offered here: the field takes the time from the keyboard */
          }
        }}
      />
    </label>
  );
}

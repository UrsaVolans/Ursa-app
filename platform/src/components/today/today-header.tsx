// Today header (#536): the day in a large title, the date line that opens the month calendar (#110),
// "↶" back to today on another day, and Inbox. Groupings live under the panel handle (group-modes.tsx),
// Settings in the Menu header.
import { Icon } from "~/components/icons/icon";
import { useInboxCount } from "~/components/today/inbox-sheet";
import { Round } from "~/components/ui/button";
import type { Day } from "~/lib/dates";
import { dayDateLine, dayTitle } from "~/lib/format";

export function TodayHeader({
  selected,
  today,
  onBackToday,
  calendarOpen,
  onOpenCalendar,
  onOpenInbox,
}: {
  selected: Day;
  today: Day;
  onBackToday: () => void;
  calendarOpen: boolean;
  onOpenCalendar: () => void;
  onOpenInbox: () => void;
}) {
  const empty = useInboxCount() === 0;
  const date = dayDateLine(selected);

  return (
    <div data-slot="today-head">
      <h1>{dayTitle(selected, today)}</h1>
      <button
        type="button"
        data-slot="date-btn"
        aria-label={`${date}, open calendar`}
        aria-haspopup="dialog"
        aria-expanded={calendarOpen}
        onClick={onOpenCalendar}
      >
        {date}
        <Icon name="chevronDown" size={14} />
      </button>
      <div data-slot="today-head-end">
        {selected !== today ? (
          <Round size="m" aria-label="Back to today" onClick={onBackToday}>
            <Icon name="undo" size={18} stroke={2} />
          </Round>
        ) : null}
        <button
          type="button"
          data-slot="inbox-btn"
          data-empty={empty ? "" : undefined}
          aria-label={empty ? "Inbox and Someday: empty" : "Inbox and Someday"}
          onClick={onOpenInbox}
        >
          <Icon name="inbox" size={22} stroke={1.6} />
        </button>
      </div>
    </div>
  );
}

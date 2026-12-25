// Today header: the day in a large title, the date line that opens the month calendar (#110) and Inbox.
// From another day "Today" in the bottom bar returns to today, so the header has no button for it.
// Groupings live under the panel handle (group-modes.tsx), Settings in the Menu header.
import { Icon } from "~/components/icons/icon";
import { useInboxCount } from "~/components/today/inbox-sheet";
import type { Day } from "~/lib/dates";
import { dayDateLine, dayTitle } from "~/lib/format";

export function TodayHeader({
  selected,
  today,
  calendarOpen,
  onOpenCalendar,
  onOpenInbox,
}: {
  selected: Day;
  today: Day;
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
        <Icon name="chevronDown" size={12} stroke={1.6} />
      </button>
      <button
        type="button"
        data-slot="inbox-btn"
        aria-label={empty ? "Inbox and Someday: empty" : "Inbox and Someday"}
        onClick={onOpenInbox}
      >
        <Icon name="tray" size={20} stroke={1.55} />
      </button>
    </div>
  );
}

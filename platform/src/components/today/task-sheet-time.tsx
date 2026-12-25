// Time spent in the task sheet (#655): the total of the day with "Start"; a tap opens hours and
// minutes. While the timer runs the row shows it instead, with Pause and "Stop".
import { Icon } from "~/components/icons/icon";
import { useTimerClock, useTimerControls } from "~/components/shell/timer";
import { Button } from "~/components/ui/button";
import { fmtMin } from "~/lib/format";
import type { TimerItem, TimerState } from "~/lib/timer";

export function TimeSpent({
  item,
  session,
  minutes,
  ready,
  failed,
  open,
  onToggle,
  onMinutes,
}: {
  /** What "Start" puts on the clock */
  item: TimerItem;
  /** The timer of this task, running or paused */
  session: TimerState | null;
  /** Total of the day including the edits of this sheet */
  minutes: number;
  /** True once saved time is loaded — prevents edits before load (#335). */
  ready: boolean;
  /** Failed to load saved time. */
  failed: boolean;
  /** The two fields are open */
  open: boolean;
  onToggle: () => void;
  onMinutes: (minutes: number) => void;
}) {
  const { toggle, stop } = useTimerControls();
  const clock = useTimerClock(session, true);

  if (session) {
    const running = session.runningSince !== null;
    return (
      <div data-slot="ts-time" data-state={running ? "running" : "paused"}>
        <div data-slot="ts-time-row">
          <span>{running ? "Running" : "Paused"}</span>
          <b data-slot="ts-clock">{clock}</b>
          <button
            type="button"
            data-slot="ts-pause"
            aria-label={running ? "Pause" : "Resume"}
            onClick={() => void toggle(session)}
          >
            <Icon name={running ? "pause" : "play"} size={18} stroke={1.55} />
          </button>
          <Button variant="ghost" data-go="" onClick={() => void stop(session)}>
            <Icon name="stop" size={13} />
            Stop
          </Button>
        </div>
        <p>
          {ready ? `${fmtMin(minutes)} before this session · ` : ""}
          Stop saves the timer
        </p>
      </div>
    );
  }

  return (
    <div data-slot="ts-time">
      <div data-slot="ts-time-row">
        <button
          type="button"
          data-slot="ts-spent"
          aria-expanded={open}
          aria-controls="task-time"
          disabled={!ready}
          onClick={onToggle}
        >
          <span>Time spent</span>
          <b>{ready ? fmtMin(minutes) : failed ? "—" : "…"}</b>
          <i aria-hidden="true">{open ? <Icon name="chevronUp" size={14} stroke={1.55} /> : "›"}</i>
        </button>
        <Button variant="ghost" data-go="" onClick={() => void toggle(item)}>
          <Icon name="play" size={15} stroke={1.55} />
          Start
        </Button>
      </div>
      {open && ready ? (
        <div id="task-time" data-slot="ts-time-fields" className="animate-part-in">
          <NumberField
            label="Hours"
            max={23}
            value={Math.floor(minutes / 60)}
            onChange={(h) => onMinutes(h * 60 + (minutes % 60))}
          />
          <NumberField
            label="Minutes"
            max={59}
            value={minutes % 60}
            onChange={(m) => onMinutes(Math.floor(minutes / 60) * 60 + m)}
          />
        </div>
      ) : null}
    </div>
  );
}

function NumberField({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label data-slot="unit-field">
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={2}
        aria-label={label}
        value={value}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
          onChange(Math.min(max, n || 0));
        }}
      />
      <span aria-hidden="true">{label}</span>
    </label>
  );
}

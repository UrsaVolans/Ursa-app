// Time block in task sheet (#330, study 116 / #615): single "Time spent" chip opening
// Hours / Minutes inputs (no ±15m chips).
import { fmtMin } from "~/lib/format";
import { cn } from "~/lib/utils";

/** Single time chip in the top row of the sheet; tapping opens Hours / Minutes. */
export function TimeChips({
  spent,
  ready,
  failed,
  open,
  onToggle,
}: {
  /** Total minutes for the day including current delta. */
  spent: number;
  /** True once saved time is loaded — prevents edits before load (#335). */
  ready: boolean;
  /** Failed to load saved time. */
  failed: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      data-slot="chip"
      aria-expanded={open}
      aria-controls="task-time"
      aria-label={
        ready
          ? `Spent ${fmtMin(spent)}, enter manually`
          : failed
            ? "Time failed to load"
            : "Time loading"
      }
      disabled={!ready}
      className={cn(
        "flex min-h-btn-m flex-none items-center rounded-pill bg-gray-soft px-sp-5 text-ui font-semibold disabled:text-ink3",
        open && "bg-sel text-sel-ink",
      )}
      onClick={onToggle}
    >
      {ready ? (spent > 0 ? `Time spent · ${fmtMin(spent)}` : "Time spent") : failed ? "—" : "…"}
    </button>
  );
}

/** Hour and minute input row below the top buttons. */
export function TimeFields({
  spent,
  baseSpent,
  setDelta,
}: {
  spent: number;
  baseSpent: number;
  setDelta: (delta: number) => void;
}) {
  return (
    <div
      id="task-time"
      data-slot="ttime"
      // Matches .hm in prototype: 6 px bottom padding inside the row and no outer margin (#295).
      className="flex items-center gap-sp-3 px-sp-1 pt-sp-2 pb-sp-3"
    >
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={23}
        aria-label="Hours"
        data-slot="hm"
        value={Math.floor(spent / 60) || ""}
        onChange={(e) => {
          const h = parseInt(e.target.value, 10) || 0;
          setDelta(Math.max(0, h * 60 + (spent % 60)) - baseSpent);
        }}
      />
      <small className="mr-sp-2 text-ink3">h</small>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={59}
        aria-label="Minutes"
        data-slot="hm"
        value={spent % 60 || ""}
        onChange={(e) => {
          const m = parseInt(e.target.value, 10) || 0;
          setDelta(Math.max(0, Math.floor(spent / 60) * 60 + m) - baseSpent);
        }}
      />
      <small className="text-ink3">min</small>
    </div>
  );
}

// Time block in task sheet (#330, from task-sheet.tsx): "−15м · spent · +15м" and hour/minute input (#295).
import { fmtMin } from "~/lib/format";
import { cn } from "~/lib/utils";

type SetDelta = (update: (d: number) => number) => void;

/** Three time buttons in the top row of the sheet. */
export function TimeChips({
  spent,
  baseSpent,
  ready,
  failed,
  open,
  onToggle,
  setDelta,
}: {
  /** Total minutes for the day including current delta. */
  spent: number;
  /** Minutes already saved for the day. */
  baseSpent: number;
  /** True once saved time is loaded — prevents edits before load (#335). */
  ready: boolean;
  /** Failed to load saved time. */
  failed: boolean;
  open: boolean;
  onToggle: () => void;
  setDelta: SetDelta;
}) {
  return (
    <>
      <button
        type="button"
        data-slot="chip"
        className="flex min-h-btn-m flex-none items-center rounded-pill bg-gray-soft px-sp-5 text-ui font-semibold disabled:text-ink3"
        disabled={!ready}
        onClick={() => setDelta((d) => Math.max(-baseSpent, d - 15))}
      >
        −15м
      </button>
      <button
        type="button"
        data-slot="chip"
        aria-expanded={open}
        aria-controls="task-time"
        aria-label={
          ready
            ? `Затрачено ${fmtMin(spent)}, ввести вручную`
            : failed
              ? "Время не загрузилось"
              : "Время загружается"
        }
        disabled={!ready}
        className={cn(
          "flex min-h-btn-m flex-none items-center rounded-pill bg-gray-soft px-sp-5 text-ui font-semibold disabled:text-ink3",
          open && "bg-sel text-white",
        )}
        onClick={onToggle}
      >
        {ready ? fmtMin(spent) : failed ? "—" : "…"}
      </button>
      <button
        type="button"
        data-slot="chip"
        className="flex min-h-btn-m flex-none items-center rounded-pill bg-gray-soft px-sp-5 text-ui font-semibold disabled:text-ink3"
        disabled={!ready}
        onClick={() => setDelta((d) => d + 15)}
      >
        +15м
      </button>
    </>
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
        aria-label="Часы"
        data-slot="hm"
        value={Math.floor(spent / 60) || ""}
        onChange={(e) => {
          const h = parseInt(e.target.value, 10) || 0;
          setDelta(Math.max(0, h * 60 + (spent % 60)) - baseSpent);
        }}
      />
      <small className="mr-sp-2 text-ink3">ч</small>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={59}
        aria-label="Минуты"
        data-slot="hm"
        value={spent % 60 || ""}
        onChange={(e) => {
          const m = parseInt(e.target.value, 10) || 0;
          setDelta(Math.max(0, Math.floor(spent / 60) * 60 + m) - baseSpent);
        }}
      />
      <small className="text-ink3">мин</small>
    </div>
  );
}

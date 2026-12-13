// Время в шторке дела (#330, из task-sheet.tsx): «−15м · затрачено · +15м» и ввод часов и минут (#295).
import { fmtMin } from "~/lib/format";
import { cn } from "~/lib/utils";

type SetDelta = (update: (d: number) => number) => void;

/** Три кнопки времени в верхней строке шторки. */
export function TimeChips({
  spent,
  baseSpent,
  ready,
  failed,
  open,
  onToggle,
  setDelta,
}: {
  /** Минуты за день с добавкой. */
  spent: number;
  /** Минуты, уже записанные за день. */
  baseSpent: number;
  /** Записанное время загрузилось — до этого время не правится (#335). */
  ready: boolean;
  /** Время не загрузилось. */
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

/** Ввод часов и минут под верхней строкой. */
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
      // Как .hm в прототипе: снизу 6 px отступа внутри строки и без внешнего (#295).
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

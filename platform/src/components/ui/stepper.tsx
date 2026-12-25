// Stepper: minus, value, plus in one pill (goal of a habit, units per day).
// Look and movement are in parts.css.
import { Icon } from "~/components/icons/icon";
import { cn } from "~/lib/utils";

export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  step = 1,
  format = String,
  className,
}: {
  /** What is being counted, for screen readers */
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Text of the value, e.g. with a unit */
  format?: (value: number) => string;
  className?: string;
}) {
  const button =
    "grid size-step-btn flex-none place-items-center rounded-pill disabled:opacity-[0.34]";
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="stepper"
      className={cn("inline-flex h-btn-m items-center gap-sp-5 rounded-pill px-sp-3", className)}
    >
      <button
        type="button"
        aria-label="Less"
        className={button}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
      >
        <Icon name="minus" size={17} stroke={2} />
      </button>
      <span
        aria-live="polite"
        className="min-w-step-min text-center text-body font-medium text-goal tabular-nums"
      >
        {format(value)}
      </span>
      <button
        type="button"
        aria-label="More"
        className={button}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
      >
        <Icon name="plus" size={17} stroke={2} />
      </button>
    </div>
  );
}

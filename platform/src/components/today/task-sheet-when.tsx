// "Когда" (When) section in task sheet (#330, from task-sheet.tsx): repeat, "Сегодня / Завтра / Без даты / С датой"
// (native calendar via showPicker, #94) and part of day. State lives in task-sheet.tsx.
import { useRef } from "react";
import { Icon } from "~/components/icons/icon";
import type { UiIconName } from "~/components/icons/paths";
import type { Day } from "~/lib/dates";
import { repeatLabel, type RepeatRule } from "~/lib/repeat";
import { openDatePicker } from "~/lib/show-picker";
import { PART_KEYS, PART_NAMES, type WhenKey } from "~/lib/task-sheet";
import type { PartKey } from "~/lib/today-board";
import { cn } from "~/lib/utils";

const WHEN_ICONS: Record<WhenKey, UiIconName> = {
  today: "whenToday",
  tomorrow: "tomorrow",
  none: "whenNone",
  custom: "whenCustom",
};

const PART_ICONS: Record<PartKey, UiIconName> = {
  morning: "whenMorning",
  day: "whenDay",
  evening: "whenEvening",
  any: "whenAny",
};

export function WhenBlock({
  repeat,
  repeatStart,
  inSeries,
  when,
  date,
  part,
  grow,
  onWhen,
  onDate,
  onPart,
  onRepeat,
}: {
  repeat: RepeatRule | null;
  /** Anchor day for the repeat label. */
  repeatStart: Day;
  /** Opening a single occurrence of a repeating series — date cannot be changed. */
  inSeries: boolean;
  when: WhenKey;
  date: Day | null;
  part: PartKey;
  /** Button just pressed — expands its short label. */
  grow: string | null;
  onWhen: (key: Exclude<WhenKey, "custom">) => void;
  onDate: (date: Day | null) => void;
  onPart: (part: PartKey) => void;
  onRepeat: () => void;
}) {
  const dateRef = useRef<HTMLInputElement>(null);
  const custom = when === "custom";

  return (
    <>
      <p className="mb-sp-5 mt-sp-3 text-small text-ink2">When</p>
      {repeat ? (
        <div data-slot="whenrow" className="mb-sp-4 flex flex-wrap gap-sp-4">
          <button
            type="button"
            data-slot="repeat-chip"
            aria-label={`Repeat: ${repeatLabel(repeat, repeatStart)}`}
            className="flex min-h-btn-m max-w-full items-center gap-sp-4 rounded-pill border border-chip-on-edge bg-chip-on-bg px-sp-7 text-ui font-semibold text-chip-on-ink"
            onClick={onRepeat}
          >
            <Icon name="repeat" size={20} className="text-chip-on-ink" />
            <span className="truncate">{repeatLabel(repeat, repeatStart)}</span>
          </button>
        </div>
      ) : null}
      <div
        data-slot="whenrow"
        className={cn("mb-sp-4 flex flex-wrap gap-sp-4", inSeries && "hidden")}
      >
        {(
          [
            ["today", "Today"],
            ["tomorrow", "Tomorrow"],
            ["none", "No date"],
          ] as const
        ).map(([key, label]) => (
          <IconChip
            key={key}
            icon={WHEN_ICONS[key]}
            label={label}
            pressed={when === key}
            grow={grow === key}
            onClick={() => onWhen(key)}
          />
        ))}
        <label
          data-slot="datechip"
          className={cn(
            "relative inline-flex min-h-btn-m flex-none items-center justify-center overflow-hidden rounded-pill border border-transparent bg-gray-soft px-sp-5 text-ui font-semibold",
            custom && "border-chip-on-edge bg-chip-on-bg text-chip-on-ink",
          )}
        >
          <Icon name="whenCustom" size={20} className={custom ? "text-chip-on-ink" : undefined} />
          <span
            className={cn(
              "max-w-0 overflow-hidden whitespace-nowrap",
              custom && "ml-sp-4 max-w-[60vw]",
            )}
          >
            Pick date
          </span>
          <input
            ref={dateRef}
            type="date"
            aria-label="Pick date"
            value={date ?? ""}
            data-slot="date-input"
            onPointerDown={() => openDatePicker(dateRef.current)}
            onClick={() => openDatePicker(dateRef.current)}
            onChange={(e) => onDate(e.target.value || null)}
          />
        </label>
        {custom && date ? (
          <p data-slot="whenline" className="basis-full text-small text-ink2">
            {new Date(date + "T12:00").toLocaleDateString("en-US", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
        ) : null}
      </div>

      <div data-slot="whenrow" className="mb-sp-4 flex flex-wrap gap-sp-4">
        {PART_KEYS.map((k) => (
          <IconChip
            key={k}
            icon={PART_ICONS[k]}
            label={PART_NAMES[k]}
            pressed={part === k}
            grow={grow === k}
            className="px-sp-6"
            onClick={() => onPart(k)}
          />
        ))}
      </div>
    </>
  );
}

function IconChip({
  icon,
  label,
  pressed,
  grow,
  onClick,
  className,
}: {
  icon: UiIconName;
  label: string;
  pressed: boolean;
  grow?: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      data-slot="chip"
      aria-pressed={pressed}
      aria-label={label}
      className={cn(
        "flex min-h-btn-m flex-none items-center justify-center gap-0 rounded-pill border border-transparent bg-gray-soft px-sp-5 text-ui font-semibold",
        // Keep selected padding at px-sp-5: in prototype, .chips .chip.icchip overrides .icchip[aria-pressed] (#294).
        pressed && "border-chip-on-edge bg-chip-on-bg text-chip-on-ink",
        grow && pressed && "data-grow",
        className,
      )}
      onClick={onClick}
    >
      <Icon name={icon} size={20} className={pressed ? "text-chip-on-ink" : undefined} />
      <span data-slot="icchip-label" className={cn(pressed && "on")}>
        {label}
      </span>
    </button>
  );
}

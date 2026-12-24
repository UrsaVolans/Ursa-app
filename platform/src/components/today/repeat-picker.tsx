// Repeat settings (#84, #655): replace the content of the task sheet. Presets follow the date of
// the task; "Custom" sets the interval, the days and the end. "Apply" hands the rule back to the
// sheet, where "Save" keeps it.
import { type ReactNode, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Segmented } from "~/components/ui/segmented";
import { FormHead, SheetBody } from "~/components/ui/sheet";
import { useSheetGrow } from "~/components/ui/sheet-motion";
import { addDays, type Day, isDay, weekday } from "~/lib/dates";
import { dayShort } from "~/lib/format";
import {
  cleanRule,
  nextOccurrence,
  presetLabel,
  presetOf,
  presetRule,
  REPEAT_MAX_COUNT,
  REPEAT_MAX_EVERY,
  REPEAT_PRESETS,
  type RepeatRule,
  type RepeatUnit,
} from "~/lib/repeat";
import { WEEKDAYS_TWO } from "~/lib/task-sheet";
import { cn } from "~/lib/utils";

type End = "never" | "until" | "count";

const UNITS: { value: RepeatUnit; label: string }[] = [
  { value: "day", label: "days" },
  { value: "week", label: "weeks" },
  { value: "month", label: "months" },
  { value: "year", label: "years" },
];

const ENDS: { value: End; label: string }[] = [
  { value: "never", label: "Never" },
  { value: "until", label: "On date" },
  { value: "count", label: "After" },
];

/** Numbers stay as typed text, so a field can be cleared and typed again. */
type Custom = {
  every: string;
  unit: RepeatUnit;
  weekdays: number[];
  monthDay: string;
  end: End;
  until: string;
  count: string;
};

const customOf = (rule: RepeatRule | null, day: Day): Custom => ({
  every: String(rule?.every ?? 1),
  unit: rule?.unit ?? "day",
  weekdays: rule?.weekdays?.length ? rule.weekdays : [weekday(day)],
  monthDay: String(rule?.monthDay ?? Number(day.slice(8))),
  end: rule?.until ? "until" : rule?.count ? "count" : "never",
  until: rule?.until ?? addDays(day, 30),
  count: String(rule?.count ?? 10),
});

const whole = (text: string, max: number): number | null => {
  const n = /^\d+$/.test(text.trim()) ? Number(text) : 0;
  return n >= 1 && n <= max ? n : null;
};

/** The rule of the custom fields; null while a number or the end date is missing. */
function ruleOf(c: Custom): RepeatRule | null {
  const every = whole(c.every, REPEAT_MAX_EVERY);
  const monthDay = c.unit === "month" ? whole(c.monthDay, 31) : 1;
  const count = c.end === "count" ? whole(c.count, REPEAT_MAX_COUNT) : 1;
  if (!every || !monthDay || !count || (c.end === "until" && !isDay(c.until))) return null;
  return cleanRule({
    unit: c.unit,
    every,
    weekdays: c.unit === "week" ? c.weekdays : null,
    monthDay: c.unit === "month" ? monthDay : null,
    until: c.end === "until" ? c.until : null,
    count: c.end === "count" ? count : null,
  });
}

/** The next three dates of a rule that starts on `day`. */
function upcoming(rule: RepeatRule, day: Day): Day[] {
  const out: Day[] = [];
  let next = nextOccurrence(rule, day, day);
  while (next && out.length < 3) {
    out.push(next);
    next = nextOccurrence(rule, day, addDays(next, 1));
  }
  return out;
}

export function RepeatPicker({
  value,
  day,
  onApply,
  onCancel,
}: {
  /** Current rule (null = no repeat). */
  value: RepeatRule | null;
  /** Date of the task: presets follow it. */
  day: Day;
  onApply: (rule: RepeatRule | null) => void;
  onCancel: () => void;
}) {
  const [rule, setRule] = useState<RepeatRule | null>(value);
  const [custom, setCustom] = useState<Custom>(() => customOf(value, day));
  const [open, setOpen] = useState(() => presetOf(value, day) === null);
  const body = useRef<HTMLDivElement>(null);

  const chosen = open ? ruleOf(custom) : rule;
  const broken = open && !chosen;
  const dates = chosen ? upcoming(chosen, day) : [];
  const empty = !!chosen && !dates.length;
  const preset = presetOf(rule, day);
  const patch = (next: Partial<Custom>) => setCustom((c) => ({ ...c, ...next }));

  useSheetGrow(body, `${open}:${custom.unit}:${custom.end}:${dates.length}`);

  const line = broken
    ? "Check the interval and end date."
    : empty
      ? "No dates before the end."
      : "One-time task";

  return (
    <>
      <FormHead
        title="Repeat"
        onCancel={onCancel}
        save="Apply"
        quiet
        disabled={broken || empty}
        onSave={() => onApply(chosen)}
      />
      <SheetBody className="pt-0">
        <div ref={body} data-slot="repeat-ed">
          {open ? (
            <CustomFields
              custom={custom}
              patch={patch}
              day={day}
              onPresets={() => {
                setRule(ruleOf(custom));
                setOpen(false);
              }}
            />
          ) : (
            <div role="radiogroup" aria-label="How to repeat">
              {REPEAT_PRESETS.map((key) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={preset === key}
                  data-slot="repeat-option"
                  onClick={() => setRule(presetRule(key, day))}
                >
                  <span>{presetLabel(key, day)}</span>
                  {preset === key ? <Icon name="check" size={17} stroke={1.8} /> : null}
                </button>
              ))}
              <button
                type="button"
                role="radio"
                aria-checked={preset === null}
                data-slot="repeat-option"
                onClick={() => {
                  setCustom(customOf(rule, day));
                  setOpen(true);
                }}
              >
                <span>Custom</span>
                <b aria-hidden="true">›</b>
              </button>
            </div>
          )}
          <div data-slot="repeat-next" aria-live="polite">
            {dates.length ? (
              <>
                <h4>Upcoming dates</h4>
                <p>{dates.map(dayShort).join("  ·  ")}</p>
              </>
            ) : (
              <h4>{line}</h4>
            )}
          </div>
        </div>
      </SheetBody>
    </>
  );
}

function CustomFields({
  custom,
  patch,
  day,
  onPresets,
}: {
  custom: Custom;
  patch: (next: Partial<Custom>) => void;
  day: Day;
  onPresets: () => void;
}) {
  const { unit, weekdays, end } = custom;

  const toggleDay = (d: number) => {
    const next = weekdays.includes(d) ? weekdays.filter((x) => x !== d) : [...weekdays, d];
    // At least one weekday stays chosen
    if (next.length) patch({ weekdays: next.sort() });
  };

  return (
    <div data-slot="repeat-custom" className="animate-part-in">
      <button type="button" data-slot="repeat-presets" onClick={onPresets}>
        ‹ Presets
      </button>
      <Line label="Every">
        <NumberInput
          label="Every"
          value={custom.every}
          onChange={(every) => patch({ every })}
          max={REPEAT_MAX_EVERY}
        />
        <span data-slot="unit-field">
          <select
            aria-label="Repeat unit"
            value={unit}
            onChange={(e) => patch({ unit: e.target.value as RepeatUnit })}
          >
            {UNITS.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
          </select>
          <Icon name="chevronDown" size={16} stroke={1.55} />
        </span>
      </Line>

      {unit === "week" ? (
        <>
          <h4>Repeat on</h4>
          <div data-slot="repeat-days" role="group" aria-label="Repeat on">
            {WEEKDAYS_TWO.map((name, i) => (
              <button
                key={name}
                type="button"
                aria-pressed={weekdays.includes(i)}
                onClick={() => toggleDay(i)}
              >
                {name}
              </button>
            ))}
          </div>
        </>
      ) : null}
      {unit === "month" ? (
        <Line label="Day of month" className="mt-sp-5">
          <NumberInput
            label="Day of month"
            value={custom.monthDay}
            onChange={(monthDay) => patch({ monthDay })}
            max={31}
          />
        </Line>
      ) : null}

      <h4>Ends</h4>
      <Segmented label="Ends" value={end} onChange={(e) => patch({ end: e })} options={ENDS} />
      {end === "until" ? (
        <Line label="Until" className="mt-sp-5 animate-part-in">
          <span data-slot="unit-field">
            <input
              type="date"
              aria-label="Until"
              min={day}
              value={custom.until}
              onChange={(e) => patch({ until: e.target.value })}
            />
          </span>
        </Line>
      ) : null}
      {end === "count" ? (
        <Line label="After" after="occurrences" className="mt-sp-5 animate-part-in">
          <NumberInput
            label="Occurrences"
            value={custom.count}
            onChange={(count) => patch({ count })}
            max={REPEAT_MAX_COUNT}
          />
        </Line>
      ) : null}
    </div>
  );
}

function Line({
  label,
  after,
  className,
  children,
}: {
  label: string;
  after?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div data-slot="repeat-line" className={cn(className)}>
      <span>{label}</span>
      {children}
      {after ? <span>{after}</span> : null}
    </div>
  );
}

function NumberInput({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: string;
  max: number;
  onChange: (value: string) => void;
}) {
  return (
    <span data-slot="unit-field" data-narrow="">
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={String(max).length}
        aria-label={label}
        value={value}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
      />
    </span>
  );
}

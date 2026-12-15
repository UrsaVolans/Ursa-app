// "Повторять задачу" (Repeat task, #84) — inside task sheet via "Повторять" in the "…" menu.
// Design: full-width pills with an icon on the left and a check mark on the selected one,
// plus "Готово" (Done). Below simple presets is "Настроить…" (Custom…): every N, weekdays, month day, end.
// Selection is not persisted immediately; it returns to the task sheet and saves with its "Готово" button.
import { useState } from "react";
import { Icon } from "~/components/icons/icon";
import type { UiIconName } from "~/components/icons/paths";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/field";
import { Segmented } from "~/components/ui/segmented";
import { type Day, weekday } from "~/lib/dates";
import {
  cleanRule,
  presetOf,
  presetRule,
  REPEAT_MAX_COUNT,
  REPEAT_MAX_EVERY,
  REPEAT_PRESETS,
  type RepeatPreset,
  type RepeatRule,
  type RepeatUnit,
  WEEKDAYS_SHORT,
} from "~/lib/repeat";
import { cn } from "~/lib/utils";

type End = "never" | "until" | "count";

const UNITS: { value: RepeatUnit; label: string }[] = [
  { value: "day", label: "Дни" },
  { value: "week", label: "Недели" },
  { value: "month", label: "Месяцы" },
  { value: "year", label: "Годы" },
];

const ENDS: { value: End; label: string }[] = [
  { value: "never", label: "Никогда" },
  { value: "until", label: "До даты" },
  { value: "count", label: "N раз" },
];

const PRESET_ICONS: Record<RepeatPreset, UiIconName> = {
  none: "whenNone",
  day: "repeat",
  week: "repeat",
  month: "repeat",
  year: "repeat",
};

const row =
  "flex min-h-btn-l w-full items-center gap-sp-5 rounded-pill bg-gray-soft px-sp-7 text-left text-ui font-semibold";

/** Parse numeric input: integer within bounds, or null when empty. */
function intIn(value: string, min: number, max: number): number | null {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
}

export function RepeatPicker({
  value,
  day,
  onDone,
}: {
  /** Current rule (null = no repeat). */
  value: RepeatRule | null;
  /** Anchor day for simple presets: weekly uses its weekday, monthly uses its day of month. */
  day: Day;
  onDone: (rule: RepeatRule | null) => void;
}) {
  const [rule, setRule] = useState<RepeatRule | null>(value);
  const [custom, setCustom] = useState(() => presetOf(value, day) === null);
  const preset = custom ? null : presetOf(rule, day);
  // Custom inputs stay strings so the user can clear and retype them freely.
  const [every, setEvery] = useState(String(value?.every ?? 1));
  const [monthDay, setMonthDay] = useState(String(value?.monthDay ?? +day.slice(8, 10)));
  const [count, setCount] = useState(String(value?.count ?? 10));
  const end: End = rule?.until ? "until" : rule?.count ? "count" : "never";

  const base = rule ?? { unit: "day" as const, every: 1 };
  const weekdays = base.weekdays?.length ? base.weekdays : [weekday(day)];

  const pick = (p: RepeatPreset) => {
    setCustom(false);
    setRule(presetRule(p, day));
  };

  const openCustom = () => {
    setCustom(true);
    if (!rule) setRule({ unit: "day", every: 1 });
  };

  const patch = (next: Partial<RepeatRule>) => setRule({ ...base, ...next });

  const setUnit = (unit: RepeatUnit) =>
    patch({
      unit,
      weekdays: unit === "week" ? weekdays : null,
      monthDay: unit === "month" ? (intIn(monthDay, 1, 31) ?? +day.slice(8, 10)) : null,
    });

  const toggleWeekday = (d: number) => {
    const set = new Set(weekdays);
    if (set.has(d)) set.delete(d);
    else set.add(d);
    // Always keep at least one weekday selected.
    if (set.size) patch({ weekdays: [...set].sort() });
  };

  const setEnd = (e: End) =>
    patch({
      until: e === "until" ? (base.until ?? day) : null,
      count: e === "count" ? (intIn(count, 1, REPEAT_MAX_COUNT) ?? 10) : null,
    });

  return (
    <div data-slot="repeat-ed">
      <div className="mb-sp-7 flex items-center gap-sp-5">
        <h3 data-grab className="m-0 flex-1 text-h2 font-extrabold">
          Повторять задачу
        </h3>
        <Button
          type="button"
          className="min-h-btn-m w-auto bg-sel px-sp-7"
          onClick={() => onDone(rule ? cleanRule(rule) : null)}
        >
          Готово
        </Button>
      </div>

      <div role="radiogroup" aria-label="Как повторять" className="flex flex-col gap-sp-4">
        {REPEAT_PRESETS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={preset === key}
            className={cn(row, preset === key && "bg-sel text-white")}
            onClick={() => pick(key)}
          >
            <Icon name={PRESET_ICONS[key]} size={20} />
            <span className="flex-1">{label}</span>
            {preset === key ? <Icon name="check" size={18} stroke={2.4} /> : null}
          </button>
        ))}
        <button
          type="button"
          role="radio"
          aria-checked={custom}
          className={cn(row, custom && "bg-sel text-white")}
          onClick={openCustom}
        >
          <Icon name="settings" size={20} />
          <span className="flex-1">Настроить…</span>
          {custom ? <Icon name="check" size={18} stroke={2.4} /> : null}
        </button>
      </div>

      {custom ? (
        <div data-slot="repeat-custom" className="mt-sp-7">
          <p className="mb-sp-5 text-small text-ink2">Каждые</p>
          <div data-slot="hm-row">
            <input
              data-slot="hbnum"
              className="hbnum"
              type="number"
              inputMode="numeric"
              min={1}
              max={REPEAT_MAX_EVERY}
              aria-label="Каждые"
              value={every}
              onChange={(e) => {
                setEvery(e.target.value);
                const n = intIn(e.target.value, 1, REPEAT_MAX_EVERY);
                if (n) patch({ every: n });
              }}
            />
          </div>
          <Segmented label="Единица повтора" value={base.unit} onChange={setUnit} options={UNITS} />

          {base.unit === "week" ? (
            <>
              <p className="mt-sp-6 mb-sp-5 text-small text-ink2">Дни недели</p>
              <div className="grid grid-cols-7 gap-sp-3" role="group" aria-label="Дни недели">
                {WEEKDAYS_SHORT.map((n, i) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={weekdays.includes(i)}
                    className={cn(
                      "h-btn-m rounded-pill bg-gray-soft text-small font-semibold text-ink2",
                      weekdays.includes(i) && "bg-sel text-white",
                    )}
                    onClick={() => toggleWeekday(i)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {base.unit === "month" ? (
            <div data-slot="hm-row" className="mt-sp-6">
              <span data-slot="hml">Число месяца</span>
              <input
                data-slot="hbnum"
                className="hbnum"
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                aria-label="Число месяца"
                value={monthDay}
                onChange={(e) => {
                  setMonthDay(e.target.value);
                  const n = intIn(e.target.value, 1, 31);
                  if (n) patch({ monthDay: n });
                }}
              />
            </div>
          ) : null}

          <p className="mt-sp-6 mb-sp-5 text-small text-ink2">Конец повтора</p>
          <Segmented label="Конец повтора" value={end} onChange={setEnd} options={ENDS} />
          {end === "until" ? (
            <Input
              type="date"
              className="mt-sp-5"
              aria-label="До даты"
              min={day}
              value={base.until ?? ""}
              onChange={(e) => patch({ until: e.target.value || day, count: null })}
            />
          ) : null}
          {end === "count" ? (
            <div data-slot="hm-row" className="mt-sp-5">
              <span data-slot="hml">Сколько раз</span>
              <input
                data-slot="hbnum"
                className="hbnum"
                type="number"
                inputMode="numeric"
                min={1}
                max={REPEAT_MAX_COUNT}
                aria-label="Сколько раз"
                value={count}
                onChange={(e) => {
                  setCount(e.target.value);
                  const n = intIn(e.target.value, 1, REPEAT_MAX_COUNT);
                  if (n) patch({ count: n, until: null });
                }}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

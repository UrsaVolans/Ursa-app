// Manual habit mark input sheet (#habitMark) — app/js/habits.js (11.2).
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import type { Day } from "~/lib/dates";
import { fmtNum } from "~/lib/format";
import {
  addStep,
  habitCount,
  habitStep,
  habitValue,
  markPatch,
  type HabitMarkRecord,
} from "~/lib/habits";
import type { BoardHabit } from "~/lib/today-board";

export type HabitMarkTarget = { habit: BoardHabit; day: Day } | null;

export function HabitMarkSheet({
  target,
  marks,
  cloudOk,
  onOpenChange,
  onSave,
}: {
  target: HabitMarkTarget;
  marks: ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[];
  cloudOk: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (habitId: string, day: Day, patch: { value: number; slip: boolean }) => Promise<boolean>;
}) {
  const open = !!target;
  const [raw, setRaw] = useState("");
  const h = target?.habit;
  const day = target?.day;

  if (!h || !day) {
    return (
      <Sheet open={false} onOpenChange={onOpenChange} title="Привычка">
        {null}
      </Sheet>
    );
  }

  const step = habitStep({ kind: h.habitKind, step: h.step }) || 1;
  const unit = h.habitKind === "time" ? "мин" : h.habitKind === "amount" ? h.unit || "" : "раз";
  const unitShort = h.habitKind === "time" ? "м" : "";
  const nowText = habitCount(
    { id: h.id, kind: h.habitKind, dir: h.dir, goal: h.goal, unit: h.unit },
    day,
    marks,
  );

  const apply = async (next: number) => {
    if (!cloudOk) {
      toast("Облако не на связи — ничего не сохраняю");
      return;
    }
    const ok = await onSave(h.id, day, markPatch({ dir: h.dir, goal: h.goal }, next));
    if (ok) setRaw("");
  };

  const parseInput = () => Number(String(raw).replace(",", "."));

  const save = async (add: boolean) => {
    const n = parseInput();
    if (!Number.isFinite(n) || n < 0 || (!add && !n && String(raw).trim() === "")) {
      toast("Введи число");
      return;
    }
    const next = add ? habitValue(marks, h.id, day) + n : n;
    await apply(next);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) setRaw("");
        onOpenChange(o);
      }}
      title={h.title.trim() || "Привычка"}
    >
      <div data-slot="habit-mark">
        <p data-slot="datainfo" className="mb-sp-2 text-small text-ink2">
          Сейчас: {nowText}
        </p>
        {/* No mb: only .hm padding-top (--sp-2 = 4px) separates from input, matching prototype */}
        <div className="flex flex-wrap gap-sp-4" data-slot="hm-quick">
          {(
            [
              [`−${fmtNum(step)}${unitShort}`, -step],
              [`+${fmtNum(step)}${unitShort}`, step],
              ["Снять", null],
            ] as const
          ).map(([label, d]) => (
            <button
              key={label}
              type="button"
              data-slot="chip"
              className="flex min-h-btn-m flex-none items-center rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold"
              onClick={() => {
                const next = d === null ? 0 : addStep(habitValue(marks, h.id, day), d);
                void apply(next);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div data-slot="hm-row">
          <input
            data-slot="hbnum"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            placeholder="0"
            aria-label="Сколько"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void save(true);
              }
            }}
            className="hbnum"
          />
          <small data-slot="hm-unit" className="text-tiny">
            {unit}
          </small>
        </div>
        <div className="mt-sp-8 flex gap-sp-5">
          <Button className="flex-1" onClick={() => void save(true)}>
            Добавить
          </Button>
          <Button className="flex-1" onClick={() => void save(false)}>
            Ввести итог
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

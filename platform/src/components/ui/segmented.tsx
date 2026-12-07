// Переключатель-сегмент: «Все / Задачи / Привычки», «Идея / Баг» (.seg в прототипе).
// Выбранный сегмент — светлая подложка (в теме B — серая, токен --seg-on).
import type { ReactNode } from "react";
import { cn } from "~/lib/utils";

export type SegmentOption<T extends string> = { value: T; label: ReactNode; title?: string };

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  /** Что выбирают — для экранного диктора */
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="segmented"
      className={cn("flex flex-1 rounded-pill bg-soft p-sp-2 shadow-card", className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className="flex h-btn-m flex-1 items-center justify-center gap-sp-3 rounded-pill text-ui text-ink2 aria-pressed:bg-seg-on aria-pressed:font-bold aria-pressed:text-ink aria-pressed:shadow-card"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// Segmented control: "All / Tasks / Habits", "Idea / Bug" (.seg in prototype).
// Selected segment sits on a sliding thumb that springs between options (#534); styles in motion.css.
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { cn } from "~/lib/utils";

export type SegmentOption<T extends string> = { value: T; label: ReactNode; title?: string };

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  /** Accessible label for screen readers describing what is being selected */
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  // Thumb geometry; null until measured, so the first paint shows the static pressed style
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);
  const index = options.findIndex((o) => o.value === value);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const on = el.querySelector<HTMLElement>('button[aria-pressed="true"]');
      setThumb(on ? { x: on.offsetLeft, w: on.offsetWidth } : null);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [index, options.length]);

  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      data-slot="segmented"
      {...(thumb ? { "data-thumb": "" } : {})}
      className={cn("relative flex flex-1 rounded-pill bg-soft p-sp-2 shadow-card", className)}
    >
      {thumb ? (
        <span
          data-slot="seg-thumb"
          aria-hidden="true"
          style={{ transform: `translateX(${thumb.x}px)`, width: thumb.w }}
        />
      ) : null}
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className="relative flex h-btn-m flex-1 items-center justify-center gap-sp-3 rounded-pill text-ui text-ink2 aria-pressed:bg-seg-on aria-pressed:font-semibold aria-pressed:text-seg-ink aria-pressed:shadow-card"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

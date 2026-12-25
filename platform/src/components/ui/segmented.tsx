// Segmented control: "All / Tasks / Habits", "Idea / Bug".
// Selected segment sits on a sliding thumb that moves between options; its look is in parts.css.
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { cn } from "~/lib/utils";

export type SegmentOption<T extends string> = { value: T; label: ReactNode; title?: string };

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  last,
  className,
}: {
  /** Accessible label for screen readers describing what is being selected */
  label: string;
  options: SegmentOption<T>[];
  /** null: nothing is chosen yet */
  value: T | null;
  onChange: (value: T) => void;
  /** A segment of its own kind after the options; it carries `data-on` while it is the chosen one */
  last?: ReactNode;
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
      const on = el.querySelector<HTMLElement>(':is(button[aria-pressed="true"], [data-on])');
      setThumb(on ? { x: on.offsetLeft, w: on.offsetWidth } : null);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [index, options.length, last]);

  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      data-slot="segmented"
      {...(thumb ? { "data-thumb": "" } : {})}
      className={cn(
        "relative flex h-seg-h min-h-seg-h flex-1 rounded-ctl border border-seg-edge bg-seg-track p-seg-pad",
        className,
      )}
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
          className="relative flex flex-1 items-center justify-center gap-sp-3 rounded-thumb px-sp-3 text-ui text-ink2 aria-pressed:font-medium aria-pressed:text-seg-ink"
        >
          {o.label}
        </button>
      ))}
      {last}
    </div>
  );
}

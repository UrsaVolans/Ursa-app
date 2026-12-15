// Spheres sheet (Variant 2): week summary, balance wheel, and secondary "Звёзды" (Stars) view.
// Wheel shows active days per sphere out of 7; stars show share of the week (lib/sphere-wheel.ts).
// Default initial view is controlled by spheresView in Settings (lib/variants.ts); can also toggle here.
import { useMemo, useState } from "react";
import { useVariant } from "~/components/settings/use-variant";
import { Segmented } from "~/components/ui/segmented";
import { useBalanceData } from "~/data/sphere-activity";
import type { Row } from "~/data/collections";
import { addDays, type Day, today, weekStart } from "~/lib/dates";
import { fmtMin, plural } from "~/lib/format";
import { liveSpheres } from "~/lib/spheres";
import {
  arcPath,
  sectorPath,
  starPoints,
  wheelAverage,
  type WheelRow,
  wheelRows,
} from "~/lib/sphere-wheel";
import { VARIANTS } from "~/lib/variants";

const R0 = 34;
const R1 = 96;

function weekTitle(from: Day, to: Day): string {
  const d = (x: Day) => Number(x.slice(8, 10));
  const month = (x: Day) =>
    new Date(`${x}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const m1 = month(from);
  const m2 = month(to);
  // e.g. "7 – 13 December" / "November 29 – December 5"
  const g = (x: Day) =>
    new Date(`${x}T12:00:00Z`).toLocaleDateString("en-US", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });
  return m1 === m2 ? `${d(from)} – ${g(to)}` : `${g(from)} – ${g(to)}`;
}

const BALANCE_VIEW_LABELS: Record<
  (typeof VARIANTS)["spheresView"]["options"][number]["value"],
  string
> = {
  wheel: "Wheel",
  stars: "Stars",
};

export function SphereDash({ spheres }: { spheres: Row<"spheres">[] }) {
  const nowDay = today();
  const from = weekStart(nowDay);
  const to = addDays(from, 6);
  const data = useBalanceData(from, to);
  const [view, setView] = useVariant("spheresView");
  const [sel, setSel] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      wheelRows(
        liveSpheres(spheres).map((s) => ({
          id: s.id,
          title: s.title || "Untitled",
          color: s.color,
        })),
        from,
        to,
        data,
      ),
    [spheres, from, to, data],
  );
  const minutes = rows.reduce((a, r) => a + r.minutes, 0);
  const picked = rows.find((r) => r.id === sel) ?? null;
  const pick = (id: string) => setSel((cur) => (cur === id ? null : id));

  if (!rows.length) return null;
  const sorted = [...rows].sort((a, b) => b.days - a.days || b.share - a.share);
  const hi = sorted[0]!;
  const lo = sorted[sorted.length - 1]!;

  return (
    <section data-slot="sphere-dash" aria-label="Sphere balance for the week">
      <div data-slot="sum-head">
        <h2>{weekTitle(from, to).toUpperCase()}</h2>
        <small>{fmtMin(minutes)} this week</small>
      </div>
      <Segmented
        label="Balance view"
        options={VARIANTS.spheresView.options.map((o) => ({
          value: o.value,
          label: BALANCE_VIEW_LABELS[o.value],
        }))}
        value={view}
        onChange={setView}
      />
      <div data-slot="sum-tile" className="wide" data-view={view}>
        {view === "wheel" ? (
          <Wheel rows={rows} sel={sel} onPick={pick} />
        ) : (
          <Stars rows={rows} sel={sel} onPick={pick} />
        )}
        <p data-slot="wheel-note">
          {view === "wheel"
            ? "Each sector is how many days this week you touched the sphere: a task, a habit, or 15 minutes"
            : "The farther a star is from the center, the larger its share of the week; bigger means more done"}
        </p>
      </div>
      <div data-slot="sum-grid">
        <div data-slot="sum-tile">
          <h3>Strongest</h3>
          <b data-slot="wheel-name">
            <i style={{ background: hi.color }} />
            {hi.title}
          </b>
          <span>
            {hi.days} of 7 {plural(7, ["day", "days", "days"])} · {hi.share}%
          </span>
        </div>
        <div data-slot="sum-tile">
          <h3>Lagging</h3>
          <b data-slot="wheel-name">
            <i style={{ background: lo.color }} />
            {lo.title}
          </b>
          <span>
            {lo.days} of 7 {plural(7, ["day", "days", "days"])} · {lo.share}%
          </span>
        </div>
      </div>
      {picked ? (
        <p data-slot="wheel-picked" aria-live="polite">
          {picked.title}: {picked.days} of 7 days · {fmtMin(picked.minutes)} · {picked.share}% of
          the week
        </p>
      ) : null}
    </section>
  );
}

function Wheel({
  rows,
  sel,
  onPick,
}: {
  rows: WheelRow[];
  sel: string | null;
  onPick: (id: string) => void;
}) {
  const n = rows.length;
  const st = (2 * Math.PI) / n;
  const gap = n > 1 ? 0.03 : 0;
  const picked = rows.find((r) => r.id === sel);
  return (
    <div data-slot="wheel" className={sel ? "has" : undefined}>
      <svg viewBox="0 0 200 200" role="img" aria-label="Sphere balance wheel">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <circle key={f} data-slot="wheel-grid" cx="100" cy="100" r={R0 + (R1 - R0) * f} />
        ))}
        {rows.map((r, i) => {
          const a0 = i * st + gap;
          const a1 = (i + 1) * st - gap;
          const rr = R0 + ((R1 - R0) * r.days) / 7;
          const on = r.id === sel;
          return (
            <g key={r.id} style={{ ["--c" as string]: r.color }}>
              <path data-slot="wheel-bg" d={sectorPath(100, R0, R1, a0, a1)} />
              {r.days ? (
                <path
                  data-slot="wheel-sec"
                  data-on={on ? "" : undefined}
                  d={sectorPath(100, R0, rr, a0, a1)}
                />
              ) : null}
              {r.days ? <path data-slot="wheel-arc" d={arcPath(100, rr, a0, a1)} /> : null}
              <path
                data-slot="wheel-hit"
                d={sectorPath(100, R0, R1, a0, a1)}
                role="button"
                tabIndex={0}
                aria-label={`${r.title}: ${r.days} of 7 days`}
                aria-pressed={on}
                onClick={() => onPick(r.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onPick(r.id);
                  }
                }}
              />
            </g>
          );
        })}
      </svg>
      <div data-slot="wheel-core" aria-hidden="true">
        <b>{picked ? picked.days : wheelAverage(rows)}</b>
        <span>{picked ? `${picked.title.split(/[ ,]/)[0]} · of 7` : "days on average"}</span>
      </div>
    </div>
  );
}

function Stars({
  rows,
  sel,
  onPick,
}: {
  rows: WheelRow[];
  sel: string | null;
  onPick: (id: string) => void;
}) {
  const R = 88;
  const pts = starPoints(rows, 100, R);
  return (
    <div data-slot="stars" className={sel ? "has" : undefined}>
      <svg
        viewBox="-62 -14 324 228"
        role="img"
        aria-label="Sphere stars: the farther from the center, the larger the week's share"
      >
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <circle key={f} data-slot="wheel-grid" cx="100" cy="100" r={R * f} />
        ))}
        {pts.map((p, i) => {
          const r = rows[i]!;
          return (
            <line
              key={`l${p.id}`}
              data-slot="star-ln"
              style={{ ["--c" as string]: r.color }}
              x1="100"
              y1="100"
              x2={p.x.toFixed(1)}
              y2={p.y.toFixed(1)}
            />
          );
        })}
        <circle data-slot="star-core" cx="100" cy="100" r="5" />
        {pts.map((p, i) => {
          const r = rows[i]!;
          const on = r.id === sel;
          const c = Math.cos(p.a);
          const anchor = Math.abs(c) < 0.3 ? "middle" : c > 0 ? "start" : "end";
          const lx = 100 + (R + 10) * Math.cos(p.a);
          const ly =
            100 +
            (R + 10) * Math.sin(p.a) +
            (Math.sin(p.a) > 0.5 ? 8 : Math.sin(p.a) < -0.5 ? -3 : 3);
          return (
            <g
              key={p.id}
              data-slot="star"
              data-on={on ? "" : undefined}
              style={{ ["--c" as string]: r.color }}
              role="button"
              tabIndex={0}
              aria-label={`${r.title}: ${r.share}% of the week`}
              aria-pressed={on}
              onClick={() => onPick(r.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onPick(r.id);
                }
              }}
            >
              <circle data-slot="star-glow" cx={p.x} cy={p.y} r={p.size * 2.2} />
              <circle data-slot="star-dot" cx={p.x} cy={p.y} r={p.size} />
              <text data-slot="star-lb" x={lx} y={ly} textAnchor={anchor}>
                {r.title.split(/[ ,]/)[0]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

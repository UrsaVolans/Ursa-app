// Шторка «Сфер» (Variant 2): неделя, колесо баланса и второй вид «Звёзды».
// Колесо — активные дни сферы за неделю из 7; звёзды — доля недели (lib/sphere-wheel.ts).
// Какой вид первым — вариант spheresView в «Настройках» (lib/variants.ts); здесь тоже можно сменить.
// Самооценка 1–10: тап по сфере → шкала под колесом; пишется в spheres.rating / ratedAt.
import { useMemo, useState } from "react";
import { useVariant } from "~/components/settings/use-variant";
import { Segmented } from "~/components/ui/segmented";
import { useBalanceData } from "~/data/sphere-activity";
import { useRecords } from "~/data/use-data";
import type { Row } from "~/data/collections";
import { addDays, type Day, today, weekStart } from "~/lib/dates";
import { fmtMin, plural } from "~/lib/format";
import { liveSpheres } from "~/lib/spheres";
import {
  arcPath,
  nextRating,
  ratingAverage,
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
    new Date(`${x}T12:00:00Z`).toLocaleDateString("ru-RU", { month: "long", timeZone: "UTC" });
  const m1 = month(from);
  const m2 = month(to);
  // «7 – 13 декабря» / «29 ноября – 5 декабря»
  const g = (x: Day) =>
    new Date(`${x}T12:00:00Z`).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });
  return m1 === m2 ? `${d(from)} – ${g(to)}` : `${g(from)} – ${g(to)}`;
}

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
          title: s.title || "Без названия",
          color: s.color,
          rating: s.rating,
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
  const { save } = useRecords("spheres");
  const rate = (row: WheelRow, v: number) => {
    const rating = nextRating(row.rating, v);
    void save({ id: row.id, rating, ratedAt: rating == null ? null : new Date() });
  };
  const avgRating = ratingAverage(rows);

  if (!rows.length) return null;
  const sorted = [...rows].sort((a, b) => b.days - a.days || b.share - a.share);
  const hi = sorted[0]!;
  const lo = sorted[sorted.length - 1]!;

  return (
    <section data-slot="sphere-dash" aria-label="Баланс сфер за неделю">
      <div data-slot="sum-head">
        <h2>{weekTitle(from, to).toUpperCase()}</h2>
        <small>
          {fmtMin(minutes)} за неделю
          {avgRating ? ` · оценка ${avgRating}` : ""}
        </small>
      </div>
      <Segmented
        label="Вид баланса"
        options={VARIANTS.spheresView.options.map((o) => ({ value: o.value, label: o.label }))}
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
            ? "Сектор — сколько дней за неделю ты касалась сферы: дело, привычка или 15 минут; пунктир — твоя оценка 1–10"
            : "Чем дальше звезда от центра — тем больше доля недели; крупнее — больше сделано; число — твоя оценка"}
        </p>
      </div>
      <div data-slot="sum-grid">
        <div data-slot="sum-tile">
          <h3>Сильнее всего</h3>
          <b data-slot="wheel-name">
            <i style={{ background: hi.color }} />
            {hi.title}
          </b>
          <span>
            {hi.days} из 7 {plural(7, ["дня", "дней", "дней"])} · {hi.share}%
          </span>
        </div>
        <div data-slot="sum-tile">
          <h3>Провисает</h3>
          <b data-slot="wheel-name">
            <i style={{ background: lo.color }} />
            {lo.title}
          </b>
          <span>
            {lo.days} из 7 {plural(7, ["дня", "дней", "дней"])} · {lo.share}%
          </span>
        </div>
      </div>
      {picked ? (
        <>
          <p data-slot="wheel-picked" aria-live="polite">
            {picked.title}: {picked.days} из 7 дней · {fmtMin(picked.minutes)} · {picked.share}%
            недели
          </p>
          <RatingScale row={picked} onRate={(v) => rate(picked, v)} />
        </>
      ) : (
        <p data-slot="wheel-note">Тапни сферу, чтобы оценить её от 1 до 10</p>
      )}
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
      <svg viewBox="0 0 200 200" role="img" aria-label="Колесо баланса сфер">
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
              {r.rating ? (
                <path
                  data-slot="wheel-rate"
                  d={arcPath(100, R0 + ((R1 - R0) * r.rating) / 10, a0, a1)}
                />
              ) : null}
              <path
                data-slot="wheel-hit"
                d={sectorPath(100, R0, R1, a0, a1)}
                role="button"
                tabIndex={0}
                aria-label={`${r.title}: ${r.days} из 7 дней${r.rating ? `, оценка ${r.rating}` : ""}`}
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
        <span>{picked ? `${picked.title.split(/[ ,]/)[0]} · из 7` : "дней в среднем"}</span>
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
        aria-label="Звёзды сфер: чем дальше от центра, тем больше доля недели"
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
              aria-label={`${r.title}: ${r.share}% недели`}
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
                {r.rating ? <tspan data-slot="star-rate"> {r.rating}</tspan> : null}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Шкала самооценки 1–10: тап по выбранному числу снимает оценку. */
function RatingScale({ row, onRate }: { row: WheelRow; onRate: (v: number) => void }) {
  return (
    <div data-slot="rate" role="group" aria-label={`Оценка сферы «${row.title}»`}>
      <span>Как ты её сейчас ощущаешь?</span>
      <div data-slot="rate-row">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
          <button
            key={v}
            type="button"
            data-slot="rate-n"
            aria-pressed={row.rating === v}
            style={{ ["--c" as string]: row.color }}
            onClick={() => onRate(v)}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}

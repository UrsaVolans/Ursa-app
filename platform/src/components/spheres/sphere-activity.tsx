// Sphere activity on the sphere screen (#5): large "N of M days", week/month/year periods, chart.
// Bar height and line point represent invested minutes; color is the solid sphere color (--sc).
// The chart view is a TEMPORARY switch (bars · line · heat map) for every period:
// the owner will choose on live data and the surplus views will be removed; see ACTIVITY_VIEWS in lib/sphere-activity.ts.
import { type CSSProperties, useMemo, useState } from "react";
import { Card } from "~/components/ui/card";
import { Segmented } from "~/components/ui/segmented";
import { useBalanceData } from "~/data/sphere-activity";
import { type Day, today, weekday } from "~/lib/dates";
import { dayLabelShort, fmtMin, WEEKDAYS_SHORT } from "~/lib/format";
import {
  ACTIVITY_PERIODS,
  ACTIVITY_VIEWS,
  type ActivityDay,
  type ActivityPeriod,
  type ActivityView,
  activityLoadRange,
  activityText,
  type SphereActivity as Activity,
  sphereActivity,
} from "~/lib/sphere-activity";

export function SphereActivity({ sphereId }: { sphereId: string }) {
  const range = activityLoadRange(today());
  const data = useBalanceData(range.from, range.to);
  const [period, setPeriod] = useState<ActivityPeriod>("week");
  // Temporary view selection — per period (#5)
  const [views, setViews] = useState<Record<ActivityPeriod, ActivityView>>({
    week: "bars",
    month: "bars",
    year: "bars",
  });
  const view = views[period];
  const activity = useMemo(() => sphereActivity(sphereId, period, data), [sphereId, period, data]);
  const text = activityText(activity.active, activity.total);

  return (
    <Card data-slot="sphact" className="mt-sp-7">
      <p data-slot="sphnum" aria-label={text}>
        <b>{activity.active}</b>
        {text.slice(String(activity.active).length)}
      </p>
      <Segmented
        label="Activity period"
        value={period}
        onChange={setPeriod}
        options={ACTIVITY_PERIODS}
      />
      <ActivityChart activity={activity} period={period} view={view} />
      {/* TEMPORARY (#5): chart view switch, remove after the owner chooses */}
      <Segmented
        label="Chart view"
        className="mt-sp-6"
        value={view}
        onChange={(v) => setViews((s) => ({ ...s, [period]: v }))}
        options={ACTIVITY_VIEWS}
      />
    </Card>
  );
}

const dayTitle = (d: ActivityDay) =>
  `${dayLabelShort(d.day)}: ${d.minutes ? fmtMin(d.minutes) : "no minutes"}${d.active ? " · active day" : ""}`;

/** Day flags for styles and tests: active, ahead, today. */
const dayAttrs = (d: ActivityDay, todayDay?: Day) => ({
  "data-day": d.day,
  "data-active": d.active ? "" : undefined,
  "data-future": d.future ? "" : undefined,
  "data-today": todayDay && d.day === todayDay ? "" : undefined,
  title: dayTitle(d),
});

function ActivityChart({
  activity,
  period,
  view,
}: {
  activity: Activity;
  period: ActivityPeriod;
  view: ActivityView;
}) {
  const label = `Activity: ${activityText(activity.active, activity.total)}`;
  if (view === "map") return <ActivityMap activity={activity} period={period} label={label} />;
  return (
    <div data-slot="actchart" data-period={period}>
      {view === "line" ? (
        <ActivityLine activity={activity} period={period} label={label} />
      ) : (
        <ActivityBars activity={activity} label={label} />
      )}
      {period === "week" ? (
        <div data-slot="actlabels" aria-hidden="true">
          {WEEKDAYS_SHORT.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Share of the day relative to the max — bar height and point position (0…1). */
const ratio = (d: ActivityDay, max: number) => (max > 0 ? d.minutes / max : 0);

function ActivityBars({ activity, label }: { activity: Activity; label: string }) {
  return (
    <div data-slot="actbars" role="img" aria-label={label}>
      {activity.days.map((d) => (
        <span
          key={d.day}
          {...dayAttrs(d)}
          style={{ "--h": ratio(d, activity.maxMinutes) } as CSSProperties}
        />
      ))}
    </div>
  );
}

function ActivityLine({
  activity,
  period,
  label,
}: {
  activity: Activity;
  period: ActivityPeriod;
  label: string;
}) {
  const n = activity.days.length;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 50);
  const y = (d: ActivityDay) => 100 - ratio(d, activity.maxMinutes) * 100;
  const points = activity.days.map((d, i) => `${x(i)},${y(d)}`).join(" ");
  return (
    <div data-slot="actline" role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={points} />
      </svg>
      {/* Dots for week and month; 365 points for year merge into a continuous line */}
      {period !== "year"
        ? activity.days.map((d, i) => (
            <span
              key={d.day}
              {...dayAttrs(d)}
              style={{ "--x": x(i) / 100, "--y": 1 - y(d) / 100 } as CSSProperties}
            />
          ))
        : null}
    </div>
  );
}

/** Unified circular orb heat map (#463): 7 tactile week orbs, circular month grid, or year micro-orbs. */
function ActivityMap({
  activity,
  period,
  label,
}: {
  activity: Activity;
  period: ActivityPeriod;
  label: string;
}) {
  const todayDay = today();
  // Leading empty cells before the first day so days align with their weekday rows
  const lead = period === "week" ? 0 : weekday(activity.from as Day);
  return (
    <div data-slot="actmap-wrap" data-period={period}>
      {period === "week" ? (
        <div data-slot="actlabels" aria-hidden="true">
          {WEEKDAYS_SHORT.map((w) => (
            <span key={w}>{w[0]}</span>
          ))}
        </div>
      ) : null}
      <div data-slot="actmap" data-period={period} role="img" aria-label={label}>
        {Array.from({ length: lead }, (_, i) => (
          <i key={`lead-${i}`} aria-hidden="true" />
        ))}
        {activity.days.map((d) => (
          <span key={d.day} {...dayAttrs(d, todayDay)} />
        ))}
      </div>
    </div>
  );
}

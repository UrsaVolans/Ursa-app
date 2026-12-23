// Habit page (11.4, #6): title, icon, sphere, project, streak, "N of M days",
// Year / Month / Both heat map, and habit settings sheet opened from "…", matching Project screen.
import { Link, useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { HeatMonths, HeatWeek, HeatYear } from "~/components/habits/habit-heatmap";
import { Icon, PickIcon } from "~/components/icons/icon";
import { HabitMarkSheet, type HabitMarkTarget } from "~/components/today/habit-mark-sheet";
import { HabitSheet, type HabitSheetTarget } from "~/components/today/habit-sheet";
import { Round } from "~/components/ui/button";
import { Segmented } from "~/components/ui/segmented";
import { toast } from "~/components/ui/toast";
import type { Row } from "~/data/collections";
import { useCollection } from "~/data/use-data";
import { useTodayActions } from "~/data/use-today-board";
import { today } from "~/lib/dates";
import {
  type HabitMarkRecord,
  habitMonthPeriod,
  habitMonths,
  habitWeekPeriod,
  periodText,
} from "~/lib/habits";
import { HEAT_VIEW_DEFAULT, type HeatView, readHeatView, writeHeatView } from "~/lib/heat-view";
import type { BoardHabit } from "~/lib/today-board";

const VIEWS: { value: HeatView; label: string }[] = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

export function HabitPage({ habitId }: { habitId: string }) {
  const habitsQ = useCollection("habits");
  const marksQ = useCollection("habitMarks");
  const spheresQ = useCollection("spheres");
  const projectsQ = useCollection("projects");
  const nowDay = today();
  const actions = useTodayActions(nowDay);
  const goBack = useGoBack();
  const [view, setView] = useHeatView();
  const [sheet, setSheet] = useState<HabitSheetTarget>(null);
  const [markTarget, setMarkTarget] = useState<HabitMarkTarget>(null);

  const habit = (habitsQ.data ?? []).find((h) => h.id === habitId && !h.deletedAt);

  const marks = useMemo(() => {
    const map = new Map<string, HabitMarkRecord>();
    for (const m of marksQ.data ?? []) {
      if (m.habitId !== habitId) continue;
      map.set(m.id, {
        id: m.id,
        habitId: m.habitId,
        day: m.day,
        value: m.value,
        slip: m.slip,
        deletedAt: m.deletedAt,
      });
    }
    return map;
  }, [marksQ.data, habitId]);

  // Navigate back if the habit is deleted (from "…" here or on another device).
  const seen = useRef(false);
  useEffect(() => {
    if (habit) seen.current = true;
    else if (seen.current && habitsQ.data) {
      seen.current = false;
      goBack();
    }
  }, [habit, habitsQ.data, goBack]);

  const stats = useMemo(() => {
    if (!habit) return null;
    return {
      week: habitWeekPeriod(habit, marks, nowDay),
      month: habitMonthPeriod(habit, marks, nowDay),
      months: habitMonths(habit, marks, nowDay),
    };
  }, [habit, marks, nowDay]);

  const head = (settings: boolean) => (
    <div data-slot="phead">
      <Round aria-label="Back" onClick={goBack}>
        <Icon name="back" stroke={2} />
      </Round>
      <span data-slot="phtitle" />
      {settings ? (
        <div className="flex items-center gap-sp-2">
          <Round
            aria-label="Edit habit"
            onClick={() => setSheet({ mode: "edit", habitId, day: nowDay })}
          >
            <Icon name="edit" size={18} stroke={2} />
          </Round>
          <Round
            aria-label="Habit settings"
            onClick={() => setSheet({ mode: "edit", habitId, day: nowDay })}
          >
            <Icon name="more" size={20} />
          </Round>
        </div>
      ) : null}
    </div>
  );

  if (!habit || !stats) {
    // Missing habit (deleted or invalid ID) — render header with Back button matching Project screen.
    return (
      <section aria-label="Habit">
        <CloudNotice colls={["habits", "habitMarks"]} />
        {head(false)}
      </section>
    );
  }

  const spheres = (habit.sphereIds ?? [])
    .map((id) => (spheresQ.data ?? []).find((s) => s.id === id && !s.deletedAt))
    .filter(Boolean) as Row<"spheres">[];
  const project = habit.projectId
    ? (projectsQ.data ?? []).find((p) => p.id === habit.projectId && !p.deletedAt)
    : undefined;
  const board = toBoardHabit(habit);

  const tapDay = (day: string) => {
    if (!actions.cloud.ok) {
      toast(`Cloud offline (${actions.cloud.reason}) — not saving`);
      return;
    }
    // Yes/No and Quit Yes/No toggle immediately on tap like on Today;
    // timed, count, and quantity habits open manual entry for the selected day.
    if (habit.kind === "yesno") actions.tapHabit(board, marks, day);
    else setMarkTarget({ habit: board, day });
  };

  return (
    <section
      aria-label="Habit"
      data-habit-page
      style={{ ["--hc" as string]: habit.color }}
      className={habit.archived ? "is-archived" : undefined}
    >
      <CloudNotice colls={["habits", "habitMarks", "spheres", "projects"]} />
      {/* sky and panel anchor Theme D (theme-d.css); plain wrappers in themes A–C */}
      <div data-slot="sky">
        {head(true)}

        <div data-slot="pjtitle">
          <span data-slot="hpic" aria-hidden="true">
            {habit.icon ? (
              <PickIcon name={habit.icon} size={22} />
            ) : (
              <Icon name="repeat" size={22} stroke={2.2} />
            )}
          </span>
          <div data-slot="pjmeta">
            <h2>{habit.title.trim() || "Untitled"}</h2>
            {spheres.length ? (
              <span data-slot="pjsph">
                {/* Matching Project screen: first sphere dot → name (+N) → remaining dots */}
                <i style={{ background: spheres[0]!.color }} aria-hidden="true" />
                {`${spheres[0]!.title}${spheres.length > 1 ? ` +${spheres.length - 1}` : ""}`}
                {spheres.slice(1).map((x) => (
                  <i key={x.id} style={{ background: x.color }} aria-hidden="true" />
                ))}
              </span>
            ) : null}
            {project ? (
              <Link to="/projects/$projectId" params={{ projectId: project.id }} data-slot="hpproj">
                {project.title.trim() || "Untitled"}
              </Link>
            ) : null}
          </div>
          {habit.archived ? <span data-slot="hparch">Archived</span> : null}
        </div>
      </div>

      <div data-slot="panel">
        <div data-slot="hpstats">
          <div data-slot="hpweek">
            <small>Week</small>
            <b>{periodText(stats.week)}</b>
          </div>
          <div data-slot="hpmonth">
            <small>Month</small>
            <b>{periodText(stats.month)}</b>
          </div>
        </div>

        <div data-slot="hpheat">
          <Segmented label="Heat map view" options={VIEWS} value={view} onChange={setView} />
          {view === "week" ? (
            <HeatWeek habit={habit} marks={marks} todayDay={nowDay} onTap={tapDay} />
          ) : null}
          {view === "month" ? (
            <HeatMonths
              habit={habit}
              marks={marks}
              months={stats.months}
              todayDay={nowDay}
              onTap={tapDay}
            />
          ) : null}
          {view === "year" ? <HeatYear habit={habit} marks={marks} todayDay={nowDay} /> : null}
        </div>
      </div>

      <HabitSheet target={sheet} onOpenChange={(o) => !o && setSheet(null)} />
      <HabitMarkSheet
        target={markTarget}
        marks={marks}
        cloudOk={actions.cloud.ok}
        onOpenChange={(o) => !o && setMarkTarget(null)}
        onSave={async (id, day, patch) => actions.setMark(id, day, patch)}
      />
    </section>
  );
}

/** Back navigation: uses browser history, or falls back to Today when opened directly. */
function useGoBack() {
  const router = useRouter();
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();
  return useCallback(() => {
    if (canGoBack) router.history.back();
    else void navigate({ to: "/" });
  }, [canGoBack, router, navigate]);
}

/** Heat-map view preference: default on SSR, restored from localStorage in browser. */
function useHeatView() {
  const [view, setView] = useState<HeatView>(HEAT_VIEW_DEFAULT);
  useEffect(() => {
    startTransition(() => setView(readHeatView()));
  }, []);
  const change = useCallback((v: HeatView) => {
    setView(v);
    writeHeatView(v);
  }, []);
  return [view, change] as const;
}

/** Map a habit record to Today card shape for check-in handlers and manual entry sheet. */
function toBoardHabit(h: Row<"habits">): BoardHabit {
  return {
    itemKind: "habit",
    id: h.id,
    title: h.title,
    habitKind: h.kind,
    dir: h.dir,
    goal: h.goal,
    unit: h.unit ?? "",
    step: h.step ?? null,
    weekdays: h.weekdays ?? [0, 1, 2, 3, 4, 5, 6],
    dayPart: h.dayPart || "any",
    color: h.color,
    order: h.order ?? null,
    orderS: h.orderS ?? null,
    orderP: h.orderP ?? null,
    orderN: h.orderN ?? null,
    nowDay: h.nowDay ?? null,
    projectId: h.projectId ?? null,
    archived: !!h.archived,
    startDate: h.startDate ?? null,
    endDate: h.endDate ?? null,
    deletedAt: h.deletedAt ?? null,
    createdAt: h.createdAt ?? new Date(0),
    updatedAt: h.updatedAt ?? null,
    sphereIds: h.sphereIds ?? [],
  };
}

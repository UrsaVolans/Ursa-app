// Today — Timeline mode (#473): a chronological story of the day along a luminous rail.
// Layout and styles: styles/timeline.css. Logic: lib/timeline.ts (buildTimeline).
import { useEffect, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { AddButton } from "~/components/ui/add-button";
import { Round } from "~/components/ui/button";
import { HabitCard } from "~/components/today/habit-card";
import { TaskCard } from "~/components/today/task-card";
import { useCollection } from "~/data/use-data";
import { today, type Day } from "~/lib/dates";
import { firstLine, hasMore } from "~/lib/day-logs";
import { habitCount, type HabitMarkRecord } from "~/lib/habits";
import {
  isBoardHabit,
  type BoardGroupAdd,
  type BoardHabit,
  type BoardItem,
  type BoardProject,
  type BoardSphere,
  type BoardTask,
} from "~/lib/today-board";
import { buildTimeline, type TimelineNode } from "~/lib/timeline";

/** Four-point star; drawn with a unitless viewBox so CSS sizes it (no raw px in TSX). */
function Star({ slot }: { slot: string }) {
  return (
    <span data-slot={slot} aria-hidden="true">
      <svg viewBox="0 0 16 16" focusable="false">
        <path d="M8 0 L9.4 6.6 L16 8 L9.4 9.4 L8 16 L6.6 9.4 L0 8 L6.6 6.6 Z" fill="currentColor" />
      </svg>
    </span>
  );
}

export function TodayTimeline({
  day,
  tasks,
  habits,
  habitMarks,
  projects,
  spheres,
  minutesByTask,
  onToggleDone,
  onOpenTask,
  onOpenHabit,
  onHabitTap,
  onHabitMinus,
  onHabitMark,
  onNewTask,
  onOpenNote,
  onNewNote,
}: {
  day: Day;
  tasks: BoardTask[];
  habits: BoardHabit[];
  habitMarks: ReadonlyMap<string, HabitMarkRecord>;
  projects: Map<string, BoardProject>;
  spheres: BoardSphere[];
  minutesByTask: Map<string, number>;
  onToggleDone: (task: BoardTask) => void;
  onOpenTask: (task: BoardTask) => void;
  onOpenHabit: (habit: BoardHabit) => void;
  onHabitTap: (habit: BoardHabit) => void;
  onHabitMinus: (habit: BoardHabit, step: number) => void;
  onHabitMark: (habit: BoardHabit) => void;
  onNewTask: (add: BoardGroupAdd) => void;
  onOpenNote: (id: string) => void;
  onNewNote: () => void;
}) {
  const dayLogs = useCollection("dayLogs").data ?? [];
  const isToday = day === today();
  const nowRef = useRef<HTMLDivElement>(null);
  const [nowOff, setNowOff] = useState<null | "above" | "below">(null);

  // Live "now": refreshed every minute, only while the screen shows today.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!isToday) return;
    // Refresh at once when switching back to today, so "Now" is not stale from an earlier visit.
    // oxlint-disable-next-line react/set-state-in-effect -- intentional sync with the wall clock
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, [isToday]);

  // Anchor to Now on entry (170 A) and track when the user scrolls away to show "↑/↓ Now".
  useEffect(() => {
    if (!isToday) {
      // oxlint-disable-next-line react/set-state-in-effect -- clear pill when leaving today
      setNowOff(null);
      return;
    }
    const el = nowRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const root = el.closest('[data-slot="today-scroll"]');
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setNowOff(null);
          return;
        }
        const rootTop = entry.rootBounds?.top ?? 0;
        setNowOff(entry.boundingClientRect.top < rootTop ? "above" : "below");
      },
      { root: root ?? null, threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isToday, day]);

  const timeline = buildTimeline({
    day,
    nowMs,
    tasks,
    habits,
    habitMarks,
    dayLogs,
    projects,
  });

  const sphereOf = (id: string) => spheres.find((s) => s.id === id && !s.deletedAt && !s.archived);
  const liveProject = (projectId: string | null) => {
    const p = projectId ? projects.get(projectId) : undefined;
    return p && !p.deletedAt ? p : undefined;
  };

  const renderItem = (item: BoardItem) => {
    if (isBoardHabit(item)) {
      return (
        <HabitCard
          key={item.id}
          habit={item}
          day={day}
          marks={habitMarks}
          project={liveProject(item.projectId)}
          onOpen={() => onOpenHabit(item)}
          onTap={() => onHabitTap(item)}
          onMinus={(step) => onHabitMinus(item, step)}
          onOpenMark={() => onHabitMark(item)}
        />
      );
    }
    return (
      <TaskCard
        key={item.id}
        task={item}
        minutes={minutesByTask.get(item.id) ?? 0}
        spheres={item.sphereIds.map(sphereOf).filter((s): s is BoardSphere => !!s)}
        project={liveProject(item.projectId)}
        groupMode="timeline"
        groupKey="timeline"
        onToggleDone={() => onToggleDone(item)}
        onOpen={() => onOpenTask(item)}
      />
    );
  };

  const addLabel = (title: string) => `Add to “${title}”`;
  const contentNodes = timeline.nodes.filter((n) => n.kind !== "now");
  const isEmpty = contentNodes.length === 0 && timeline.anytime.length === 0;

  const renderNode = (node: TimelineNode) => {
    switch (node.kind) {
      case "anchor":
        return (
          <div key={`anchor-${node.id}`} data-slot="tl-anchor">
            <Star slot="tl-star" />
            <span data-slot="tl-anchor-label">{node.label}</span>
            {/* "+" on an anchor adds to that part of the day */}
            <Round
              size="m"
              data-slot="tl-anchor-new"
              aria-label={addLabel(node.label)}
              onClick={() => onNewTask({ part: node.period })}
            >
              <Icon name="plus" size={18} stroke={2} />
            </Round>
          </div>
        );

      case "now":
        return (
          <div key="now" ref={nowRef} data-slot="tl-now">
            <Star slot="tl-now-star" />
            <span data-slot="tl-now-label">{`Now · ${node.timeLabel}`}</span>
            <span data-slot="tl-now-line" aria-hidden="true" />
          </div>
        );

      case "done-task":
        return (
          <div key={`task-${node.id}`} data-slot="tl-row">
            <div data-slot="tl-rail">
              <span data-slot="tl-dot" aria-hidden="true" />
            </div>
            <div data-slot="tl-body">
              {node.timeLabel ? <span data-slot="tl-time">{node.timeLabel}</span> : null}
              <div data-slot="tl-card">{renderItem(node.task)}</div>
            </div>
          </div>
        );

      case "note":
        return (
          <div key={`note-${node.id}`} data-slot="tl-row">
            <div data-slot="tl-rail">
              <span data-slot="tl-dot" aria-hidden="true" />
            </div>
            <div data-slot="tl-body">
              <button type="button" data-slot="tl-note" onClick={() => onOpenNote(node.log.id)}>
                <span data-slot="tl-time">{node.timeLabel}</span>
                <span data-slot="tl-note-text">
                  {firstLine(node.log.text)}
                  {hasMore(node.log.text) ? "…" : null}
                </span>
              </button>
            </div>
          </div>
        );

      case "done-habit": {
        const h = node.habit;
        const caption =
          h.habitKind === "yesno"
            ? "Done"
            : habitCount(
                { id: h.id, kind: h.habitKind, dir: h.dir, goal: h.goal, unit: h.unit },
                day,
                habitMarks,
              );
        return (
          <div key={`habit-${node.id}`} data-slot="tl-row">
            <div data-slot="tl-rail">
              <span
                data-slot="tl-habit-orb"
                style={{ backgroundColor: h.color }}
                aria-hidden="true"
              />
            </div>
            <div data-slot="tl-body">
              <button type="button" data-slot="tl-habit-done" onClick={() => onOpenHabit(h)}>
                {node.timeLabel ? <span data-slot="tl-time">{node.timeLabel}</span> : null}
                <span data-slot="tl-habit-title">{h.title}</span>
                <span data-slot="tl-habit-meta">{caption}</span>
              </button>
            </div>
          </div>
        );
      }

      case "open-task":
      case "open-habit":
        return (
          <div key={`open-${node.id}`} data-slot="tl-row">
            <div data-slot="tl-rail">
              <span data-slot="tl-dot" aria-hidden="true" />
            </div>
            <div data-slot="tl-body">
              <div data-slot="tl-card">
                {renderItem(node.kind === "open-task" ? node.task : node.habit)}
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div data-slot="timeline">
      {isEmpty ? (
        <div data-slot="tl-empty">
          <p className="m-0">Nothing on the timeline yet</p>
          <AddButton onClick={() => onNewTask({ part: "any" })}>Add task</AddButton>
          <AddButton onClick={onNewNote}>Add note</AddButton>
        </div>
      ) : (
        <div data-slot="tl-thread">{timeline.nodes.map(renderNode)}</div>
      )}

      {timeline.anytime.length > 0 ? (
        <section data-slot="tl-any" aria-label="Anytime">
          <div data-slot="tl-any-head">
            <h2 data-slot="tl-any-title">
              ANYTIME
              <span data-slot="tl-any-count">{timeline.anytime.length}</span>
            </h2>
            <Round
              size="m"
              data-slot="tl-any-new"
              aria-label={addLabel("Anytime")}
              onClick={() => onNewTask({ part: "any" })}
            >
              <Icon name="plus" size={18} stroke={2} />
            </Round>
          </div>
          <div data-slot="tl-any-list">{timeline.anytime.map(renderItem)}</div>
        </section>
      ) : null}
      {isToday && nowOff ? (
        <button
          type="button"
          data-slot="tl-now-pill"
          aria-label="Return to Now"
          onClick={() => nowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
        >
          {nowOff === "above" ? "↑ Now" : "↓ Now"}
        </button>
      ) : null}
    </div>
  );
}

// Milestones section on the project screen: tick segments and achievement card (P5.10 / #198).
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Button } from "~/components/ui/button";
import { Icon } from "~/components/icons/icon";
import type { Row } from "~/data/collections";
import { useCollection, useRecords } from "~/data/use-data";
import { dayToDate, today } from "~/lib/dates";
import { milestoneCardLeft, milestoneProgress, sortMilestones } from "~/lib/milestones";

type CardPosition = { leftPercent: number };

export function MilestoneBar({
  projectId,
  sphereColor,
  onAddMilestones,
}: {
  projectId: string;
  sphereColor: string;
  onAddMilestones: () => void;
}) {
  const query = useCollection("milestones");
  const { save } = useRecords("milestones");
  const milestones = useMemo(
    () => sortMilestones(query.data ?? [], projectId),
    [query.data, projectId],
  );
  const { achieved, total } = milestoneProgress(milestones);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [position, setPosition] = useState<CardPosition | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const selected = milestones.find((milestone) => milestone.id === selectedId);

  useLayoutEffect(() => {
    if (!selected || !wrapRef.current || !cardRef.current) {
      setPosition(null);
      return;
    }
    const wrap = wrapRef.current;
    const card = cardRef.current;
    const place = () => {
      const tick = wrap.querySelector<HTMLElement>(
        `[data-milestone-tick="${CSS.escape(selected.id)}"]`,
      );
      if (!tick) return;
      const wrapBox = wrap.getBoundingClientRect();
      const tickBox = tick.getBoundingClientRect();
      const cardBox = card.getBoundingClientRect();
      const center = tickBox.left - wrapBox.left + tickBox.width / 2;
      const left = milestoneCardLeft(center, cardBox.width, wrapBox.width);
      setPosition({ leftPercent: wrapBox.width ? (left / wrapBox.width) * 100 : 0 });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(wrap);
    observer.observe(card);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [selected, total]);

  useLayoutEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target?.closest('[data-slot="milestone-card"], [data-slot="milestone-tick"]')) return;
      setSelectedId(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const toggleAchievement = (milestone: Row<"milestones">) => {
    save({ id: milestone.id, achieved: milestone.achieved ? null : today() });
  };

  return (
    <div data-slot="pjsec" className="pjsec pjpath" data-milestone-section>
      {milestones.length === 0 ? (
        <button
          type="button"
          data-slot="pjaddv"
          onClick={onAddMilestones}
          aria-label="Add milestones"
        >
          <Icon name="plus" size={18} stroke={2} />
          Add milestones
        </button>
      ) : (
        <div ref={wrapRef} data-slot="milestone-bar-wrap">
          <div data-slot="milestone-inline">
            <div data-slot="milestone-bar">
              {milestones.map((milestone) => (
                <button
                  key={milestone.id}
                  type="button"
                  data-slot="milestone-tick"
                  data-milestone-tick={milestone.id}
                  aria-pressed={!!milestone.achieved}
                  aria-label={`${milestone.title}${milestone.achieved ? " — achieved" : ""}`}
                  className="min-w-0 flex-1 rounded-xs border border-line bg-transparent transition-colors aria-pressed:border-transparent aria-pressed:bg-[var(--milestone-color)]"
                  style={{ "--milestone-color": sphereColor } as CSSProperties}
                  onClick={() =>
                    setSelectedId((current) => (current === milestone.id ? null : milestone.id))
                  }
                />
              ))}
            </div>
            <span data-slot="milestone-meta">
              <span className="count">
                {achieved} of {total}
              </span>{" "}
              {total === 1 ? "stage" : "stages"}
            </span>
          </div>
          {selected ? (
            <div
              ref={cardRef}
              data-slot="milestone-card"
              data-card-positioned={position ? "true" : "false"}
              className="w-mscard-w"
              style={
                {
                  "--milestone-card-left": `${position?.leftPercent ?? 0}%`,
                } as CSSProperties
              }
            >
              <b>{selected.title || "Untitled"}</b>
              {selected.achieved ? (
                <small>
                  {dayToDate(selected.achieved).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </small>
              ) : null}
              <Button
                variant="ghost"
                className="min-h-btn-m text-ui"
                onClick={() => toggleAchievement(selected)}
              >
                {selected.achieved ? "Clear mark" : "✓ Achieved"}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

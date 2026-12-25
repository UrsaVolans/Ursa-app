// Head of the project screen: the cover (or the plate of a project without a photo) and the path of
// the stages. Target: docs/design-reference.md, "Project screen". Look: styles/project-screen.css.
import { useLayoutEffect, useRef, useState } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import type { PickIconName } from "~/components/icons/paths";
import { useCoverTone } from "~/components/projects/use-cover-tone";
import type { ProjectRow } from "~/data/collections";
import { type Day } from "~/lib/dates";
import { PATH_NAMES_MAX, type PathStage, stageCaption } from "~/lib/milestones";
import { plateOf } from "~/lib/project-plate";
import { okCover, projectDeadlineText } from "~/lib/projects";

export function ProjectCover({
  project,
  onPhoto,
  onPlate,
}: {
  project: ProjectRow;
  onPhoto: (src: string) => void;
  onPlate: () => void;
}) {
  const own = okCover(project.cover) ? project.cover : null;
  const { failed } = useCoverTone(own);
  const photo = own && !failed ? own : null;
  const title = project.title.trim() || "Untitled";
  const deadline = projectDeadlineText(project);

  return (
    <div data-slot="pj-cover" {...(photo ? {} : { "data-plate": plateOf(project.id) })}>
      {photo ? <img src={photo} alt="" /> : null}
      <button
        type="button"
        data-slot="pj-cover-tap"
        aria-label={photo ? "Open photo" : "Project settings"}
        onClick={() => (photo ? onPhoto(photo) : onPlate())}
      />
      {photo ? null : (
        <PickIcon name={(project.icon as PickIconName) || "star"} size={30} stroke={1.45} />
      )}
      <div data-slot="pj-cover-foot">
        <h1>{title}</h1>
        {deadline ? (
          <span data-slot="pj-deadline" data-overdue={deadline.overdue ? "" : undefined}>
            {deadline.text}
          </span>
        ) : null}
      </div>
    </div>
  );
}

const STATE_WORDS = { reached: "Finished", current: "Current", ahead: "Open" } as const;

export function StagePath({
  path,
  onOpenDay,
}: {
  path: PathStage[];
  onOpenDay: (day: Day) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [tight, setTight] = useState(false);
  const [tapped, setTapped] = useState<string | null>(null);
  const compact = path.length > PATH_NAMES_MAX || tight;
  const names = path.map((s) => s.title).join("\n");

  // Names that do not fit in their columns leave only the marks
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () =>
      setTight(
        [...el.querySelectorAll<HTMLElement>("[data-name]")].some(
          (name) => name.scrollWidth > name.parentElement!.clientWidth,
        ),
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    void document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [names]);

  if (!path.length) return null;
  const picked = path.find((s) => s.id === tapped);
  const caption = compact
    ? stageCaption(path, tapped)
    : picked
      ? { name: picked.title, rest: STATE_WORDS[picked.state] }
      : null;

  const tap = (stage: PathStage) => {
    // With marks only the first tap names the stage, the second opens its day
    if (stage.achieved && (!compact || tapped === stage.id)) return onOpenDay(stage.achieved);
    setTapped(stage.id);
  };

  return (
    <div data-slot="pj-path" data-compact={compact ? "" : undefined}>
      <div ref={box} data-slot="pj-marks">
        {path.map((stage) => (
          <button
            key={stage.id}
            type="button"
            data-state={stage.state}
            aria-label={`${stage.title}, ${STATE_WORDS[stage.state].toLowerCase()}`}
            onClick={() => tap(stage)}
          >
            <i aria-hidden="true">
              {stage.state === "reached" ? <Icon name="check" size={12} stroke={2.6} /> : null}
            </i>
            <span data-name="">{stage.title}</span>
          </button>
        ))}
      </div>
      {caption ? (
        <p data-slot="pj-caption" aria-live="polite">
          {caption.name}
          {caption.rest ? <span> · {caption.rest}</span> : null}
        </p>
      ) : null}
    </div>
  );
}

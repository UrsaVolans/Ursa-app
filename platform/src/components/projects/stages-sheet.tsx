// Sheet "Stages": the list of the stages of a project, and one stage as a form. The only place where
// stages are edited. Target: docs/design-reference.md, "Stages". Look: styles/project-sheets.css.
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { StageForm } from "~/components/projects/stage-form";
import { SheetBody, SheetFrame, SheetHead } from "~/components/ui/sheet";
import { SheetViews, useSheetGrow } from "~/components/ui/sheet-motion";
import { toast } from "~/components/ui/toast";
import type { ProjectRow } from "~/data/collections";
import { useCloud, useCollection } from "~/data/use-data";
import { dayMonthYear } from "~/lib/format";
import { type PathStage, stagePath } from "~/lib/milestones";

/** "list", a new stage, or the id of the one that is open */
type View = "list" | "new" | (string & {});

export function StagesSheet({
  open,
  onOpenChange,
  project,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: ProjectRow;
}) {
  return (
    <SheetFrame open={open} onOpenChange={onOpenChange} split>
      {open ? <Stages project={project} /> : null}
    </SheetFrame>
  );
}

function Stages({ project }: { project: ProjectRow }) {
  const rows = useCollection("milestones").data;
  const cloud = useCloud(["projects", "milestones"]);
  const path = useMemo(() => stagePath(project, rows ?? []), [project, rows]);
  const [view, setView] = useState<View>("list");
  // Where the list was scrolled when a stage was opened
  const place = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  useSheetGrow(box, [view, path.length].join());

  const open = (next: View, from: Element) => {
    if (!cloud.ok) return void toast(`Cloud offline (${cloud.reason}) — nothing saved`);
    place.current = from.closest('[data-slot="sheet-body"]')?.scrollTop ?? 0;
    setView(next);
  };

  return (
    <div ref={box} data-slot="stages" className="flex min-h-0 flex-1 flex-col">
      <SheetViews view={view}>
        {(shown) =>
          shown === "list" ? (
            <StageList path={path} place={place} onOpen={open} />
          ) : (
            <StageForm
              project={project}
              rows={rows ?? []}
              id={shown === "new" ? null : shown}
              onDone={() => setView("list")}
            />
          )
        }
      </SheetViews>
    </div>
  );
}

function stateLine(stage: PathStage) {
  if (stage.achieved) return `Finished · ${dayMonthYear(stage.achieved)}`;
  return stage.state === "current" ? "Current" : "Open";
}

function StageList({
  path,
  place,
  onOpen,
}: {
  path: PathStage[];
  place: { current: number };
  onOpen: (view: View, from: Element) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const body = list.current?.closest<HTMLElement>('[data-slot="sheet-body"]');
    if (body) body.scrollTop = place.current;
  }, [place]);
  const reached = path.filter((s) => s.state === "reached").length;

  return (
    <>
      <SheetHead
        title={
          <>
            Stages
            {path.length ? (
              <span data-slot="stage-count">
                {reached} of {path.length}
              </span>
            ) : null}
          </>
        }
      />
      <SheetBody>
        <div ref={list} data-slot="stage-list">
          {path.map((stage) => (
            <button
              key={stage.id}
              type="button"
              data-stage={stage.id}
              data-state={stage.state}
              onClick={(e) => onOpen(stage.id, e.currentTarget)}
            >
              <i aria-hidden="true">
                {stage.state === "reached" ? <Icon name="check" size={12} stroke={2.6} /> : null}
              </i>
              <span>
                <b>{stage.title || "Untitled"}</b>
                <small>{stateLine(stage)}</small>
              </span>
              <Icon name="back" size={14} stroke={1.55} className="rotate-180" />
            </button>
          ))}
          <button
            type="button"
            data-slot="stage-new"
            onClick={(e) => onOpen("new", e.currentTarget)}
          >
            + New stage
          </button>
        </div>
      </SheetBody>
    </>
  );
}

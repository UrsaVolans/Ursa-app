// One stage: name, current, finished and its date, place in the path. All of it is a draft until
// "Save"; "Delete stage" asks and acts at once.
import { SaveErrorStrip } from "~/components/ui/state";
import { useSheetSave } from "~/components/ui/use-sheet-save";
import { useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { MonthPicker } from "~/components/today/month-picker";
import { Button } from "~/components/ui/button";
import { confirm } from "~/components/ui/confirm";
import { Field, Input } from "~/components/ui/field";
import { FormHead, SheetBody } from "~/components/ui/sheet";
import { useSheetGrow } from "~/components/ui/sheet-motion";
import type { ProjectRow } from "~/data/collections";
import { useRecords } from "~/data/use-data";
import { monthGrid } from "~/lib/calendar";
import { monthOf, today } from "~/lib/dates";
import { dayMonthYear } from "~/lib/format";
import { newId } from "~/lib/id";
import { type Milestone, type StageDraft, sortMilestones, stageSave } from "~/lib/milestones";

/** Changes left by a pull down or a tap outside; restored when the stage is opened again. */
const drafts = new Map<string, StageDraft>();

export function StageForm({
  project,
  rows,
  id,
  onDone,
}: {
  project: ProjectRow;
  rows: Milestone[];
  /** null: a new stage */
  id: string | null;
  onDone: () => void;
}) {
  const milestones = useRecords("milestones");
  const projects = useRecords("projects");
  const key = id ?? `new:${project.id}`;
  const list = sortMilestones(rows, project.id);
  const stored = list.findIndex((m) => m.id === id);
  const stage = list[stored];
  const total = stage ? list.length : list.length + 1;
  const [draft, setDraft] = useState<StageDraft>(
    () =>
      drafts.get(key) ?? {
        title: stage?.title ?? "",
        achieved: stage?.achieved ?? null,
        current: !!stage && !stage.achieved && project.currentStageId === stage.id,
        index: stage ? stored : list.length,
      },
  );
  const change = (patch: Partial<StageDraft>) =>
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      drafts.set(key, next);
      return next;
    });
  const index = Math.min(draft.index, total - 1);
  const [calendar, setCalendar] = useState(false);
  const [weeks, setWeeks] = useState(0);
  const body = useRef<HTMLDivElement>(null);
  useSheetGrow(body, [!!draft.achieved, calendar && weeks].join());

  const done = () => {
    drafts.delete(key);
    onDone();
  };

  const sheetSave = useSheetSave();
  const [madeId] = useState(newId);
  const submit = async () => {
    if (!draft.title.trim()) return;
    const stageId = stage?.id ?? madeId;
    const write = stageSave(rows, project, stageId, { ...draft, index });
    const patch = { ...write.stage, projectId: project.id };
    if (!(await sheetSave.run(() => milestones.saveAsync(patch, { silent: true })))) return;
    for (const other of write.others) milestones.save(other);
    // The project refers to the stage, so it waits until the server has it
    if (write.currentStageId !== undefined)
      projects.save({ id: project.id, currentStageId: write.currentStageId });
    done();
  };

  const onDelete = async () => {
    if (!stage) return;
    const yes = await confirm({
      title: "Delete stage?",
      text: stage.title,
      yes: "Delete stage",
      danger: true,
    });
    if (!yes) return;
    if (project.currentStageId === stage.id)
      projects.save({ id: project.id, currentStageId: null });
    milestones.remove(stage.id);
    done();
  };

  return (
    <>
      <FormHead
        title={stage ? `Stage ${stored + 1}` : "New stage"}
        onCancel={done}
        onSave={() => void submit()}
        disabled={!draft.title.trim() || sheetSave.busy}
      />
      <SheetBody>
        {sheetSave.failed ? <SaveErrorStrip /> : null}
        <div ref={body} data-slot="stage-form">
          <Field label="Name" className="mb-0">
            <Input
              className="mb-0"
              maxLength={200}
              autoComplete="off"
              value={draft.title}
              onChange={(e) => change({ title: e.target.value })}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                e.preventDefault();
                submit();
              }}
            />
          </Field>
          <div data-slot="stage-acts">
            {draft.achieved ? (
              <>
                <button
                  type="button"
                  data-slot="stage-date"
                  aria-label="Finished date"
                  aria-expanded={calendar}
                  onClick={() => {
                    setWeeks(monthGrid(monthOf(draft.achieved!)).rows);
                    setCalendar((v) => !v);
                  }}
                >
                  {dayMonthYear(draft.achieved)}
                </button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    change({ achieved: null });
                    setCalendar(false);
                  }}
                >
                  Reopen stage
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" onClick={() => change({ current: !draft.current })}>
                  {draft.current ? "Clear current" : "Make current"}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => change({ achieved: today(), current: false })}
                >
                  Mark finished
                </Button>
              </>
            )}
          </div>
          {draft.achieved && calendar ? (
            <MonthPicker
              value={draft.achieved}
              start={draft.achieved}
              max={today()}
              onPick={(achieved) => {
                change({ achieved });
                setCalendar(false);
              }}
              onRows={setWeeks}
            />
          ) : null}
          <div data-slot="stage-place">
            <span>
              Position {index + 1} of {total}
            </span>
            <Button
              variant="ghost"
              aria-label="Move up"
              disabled={index === 0}
              onClick={() => change({ index: index - 1 })}
            >
              <Icon name="arrowUp" size={18} stroke={1.8} />
            </Button>
            <Button
              variant="ghost"
              aria-label="Move down"
              disabled={index === total - 1}
              onClick={() => change({ index: index + 1 })}
            >
              <Icon name="arrowDown" size={18} stroke={1.8} />
            </Button>
          </div>
          {stage ? (
            <button type="button" data-slot="stage-delete" onClick={() => void onDelete()}>
              Delete stage
            </button>
          ) : null}
        </div>
      </SheetBody>
    </>
  );
}

// Quick add sheet (#494): one text field and a Task / Note switcher, opened by the round button
// next to the bottom bar. Task → Inbox (no date, project or sphere); Note → today's day notes.
import { useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/field";
import { Segmented } from "~/components/ui/segmented";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { useCollection, useRecords } from "~/data/use-data";
import { clockTime, today } from "~/lib/dates";
import { newId } from "~/lib/id";
import { quickNoteDraft, quickTaskDrafts, quickTaskLines, type QuickKind } from "~/lib/quick-add";

export function QuickAddSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [kind, setKind] = useState<QuickKind>("task");
  const [text, setText] = useState("");
  const [splitLines, setSplitLines] = useState(false);
  const tasksQ = useCollection("tasks");
  const tasks = useRecords("tasks");
  const logs = useRecords("dayLogs");
  const textRef = useRef<HTMLTextAreaElement>(null);
  const trimmed = text.trim();
  const lines = quickTaskLines(text);
  const multiLine = kind === "task" && lines.length >= 2;

  // Focus after the sheet slide-in finishes (matches the task and note sheets).
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => textRef.current?.focus(), 320);
    return () => window.clearTimeout(t);
  }, [open]);

  const save = () => {
    if (!trimmed) {
      textRef.current?.focus();
      return;
    }
    const day = today();
    if (kind === "task") {
      const drafts = quickTaskDrafts({
        text,
        splitLines: multiLine && splitLines,
        makeId: newId,
        tasks: tasksQ.data ?? [],
        day,
      });
      for (const draft of drafts) tasks.save(draft);
      toast(drafts.length > 1 ? `Added ${drafts.length} tasks to Inbox` : "Added to Inbox");
    } else {
      logs.save(quickNoteDraft({ text, id: newId(), day, time: clockTime() }));
      toast("Note added");
    }
    setText("");
    setSplitLines(false);
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Quick add">
      <form
        data-slot="quick-add"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="mb-sp-7">
          <Segmented
            label="What to add"
            value={kind}
            onChange={setKind}
            options={[
              { value: "task", label: "Task" },
              { value: "note", label: "Note" },
            ]}
          />
        </div>
        <Textarea
          ref={textRef}
          rows={3}
          maxLength={2000}
          aria-label={kind === "task" ? "Task text" : "Note text"}
          placeholder={kind === "task" ? "What needs doing?" : "What happened?"}
          value={text}
          onChange={(e) => {
            const next = e.target.value;
            setText(next);
            if (quickTaskLines(next).length < 2) setSplitLines(false);
          }}
          onKeyDown={(e) => {
            // Cmd/Ctrl+Enter saves; plain Enter keeps adding lines.
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              save();
            }
          }}
        />
        {multiLine ? (
          <label
            data-slot="quick-split"
            className="mt-sp-5 flex cursor-pointer items-center justify-between gap-sp-4 text-ui text-ink"
          >
            <span>One task per line</span>
            <input
              type="checkbox"
              role="switch"
              checked={splitLines}
              onChange={(e) => setSplitLines(e.target.checked)}
              className="size-sp-8 accent-[var(--accent)]"
            />
          </label>
        ) : null}
        <p className="m-0 mt-sp-3 text-small text-ink3">
          {kind === "task"
            ? multiLine && splitLines
              ? `Adds ${lines.length} tasks to the Inbox.`
              : "Goes to the Inbox. The first line is the title, the rest becomes the note."
            : "Added to today's notes."}
        </p>
        <div className="mt-sp-8">
          <Button type="submit" disabled={!trimmed}>
            Add
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

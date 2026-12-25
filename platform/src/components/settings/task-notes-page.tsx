// "Task notes" page of Settings (#661): how a note is shown on Today, with a live example that is
// the very row of Today. The example is inert: nothing in it can be pressed.
import { Icon } from "~/components/icons/icon";
import { TaskRow } from "~/components/today/task-row";
import { SPHERE_COLORS } from "~/lib/spheres";
import type { BoardTask } from "~/lib/today-board";
import { VARIANTS } from "~/lib/variants";
import { useVariant } from "./use-variant";

const SAMPLE: BoardTask = {
  id: "sample-task-note",
  title: "Pick up the prints",
  note: "Ask for matte paper and check the blue against the original. The shop closes at six.",
  date: null,
  dayPart: "",
  status: "open",
  order: null,
  projectId: null,
  deletedAt: null,
  createdAt: new Date(0),
  sphereIds: [],
};

const nothing = () => {};

export function TaskNotesPage() {
  const [mode, setMode] = useVariant("taskNotes");
  return (
    <div data-slot="task-notes">
      <h4 data-slot="set-group">In Today</h4>
      <div data-slot="set-block" role="radiogroup" aria-label="In Today">
        {VARIANTS.taskNotes.options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={mode === o.value}
            data-slot="set-row"
            onClick={() => setMode(o.value)}
          >
            <span>{o.label}</span>
            {mode === o.value ? <Icon name="check" size={17} stroke={1.8} /> : null}
          </button>
        ))}
      </div>
      <h4 data-slot="set-group">Preview</h4>
      <div data-slot="set-block" data-preview="" inert>
        <TaskRow
          task={SAMPLE}
          minutes={0}
          caption={{ name: "Studio", part: "", color: SPHERE_COLORS[3] }}
          onToggleDone={nothing}
          onOpen={nothing}
        />
      </div>
    </div>
  );
}

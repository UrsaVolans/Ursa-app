// Idea catcher (#625): waiting ideas by month, one old idea a day under "Remember this?" and those
// that have become something under "Grown". Opened from Menu; new ideas come from "+".
// Rules: lib/ideas.ts. Target: docs/design-reference.md, "Idea catcher". Look: styles/ideas.css.
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ListGate } from "~/components/cloud-notice";
import { Icon } from "~/components/icons/icon";
import { IdeaProject } from "~/components/ideas/idea-project";
import { type GrowingIdea, useIdeaGrowth } from "~/components/ideas/use-idea-growth";
import { SecondaryScroll, SecondarySky } from "~/components/shell/secondary-sky";
import type { DayLogTarget } from "~/components/today/day-logs";
import { DayLogSheet, IdeaSheet, TaskSheet } from "~/components/today/entry-sheet";
import type { TaskSheetTarget } from "~/components/today/task-sheet";
import { Button, Round } from "~/components/ui/button";
import type { Row } from "~/data/collections";
import { toastNotSaved, useCollection, useRecords } from "~/data/use-data";
import { type Day, today } from "~/lib/dates";
import { dayMonth, dayMonthYear } from "~/lib/format";
import { grownIdeas, ideaMonthHeading, ideaMonths, rememberedIdea } from "~/lib/ideas";
import { splitQuickText } from "~/lib/quick-add";
import { currentOccurrence } from "~/lib/repeat";
import { KIND_COLL, KIND_NAMES } from "~/lib/turn-into";

type Idea = Row<"ideas">;

export function IdeasScreen() {
  const { data } = useCollection("ideas");
  const records = useRecords("ideas");
  const toTask = useIdeaGrowth();
  const now = today();
  const all = data ?? [];
  const old = rememberedIdea(all, now);
  const months = ideaMonths(all.filter((i) => i !== old));
  const grown = grownIdeas(all);

  const [open, setOpen] = useState<string | null>(null);
  const [project, setProject] = useState<GrowingIdea | null>(null);
  const [busy, setBusy] = useState(false);
  const grow = async (idea: Idea) => {
    setBusy(true);
    try {
      if (!(await toTask(idea.id))) toastNotSaved();
    } catch (e) {
      console.error(e);
      toastNotSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Idea catcher" data-sec-page="ideas">
      <SecondarySky />
      <div data-slot="sec-head">
        <Round asChild aria-label="Back">
          <Link to="/menu">
            <Icon name="back" size={20} stroke={1.9} />
          </Link>
        </Round>
        <h1>Idea catcher</h1>
        <Round asChild aria-label="Search">
          <Link to="/search">
            <Icon name="search" size={21} />
          </Link>
        </Round>
      </div>
      <div data-slot="sec-panel">
        <SecondaryScroll>
          <ListGate colls={["ideas"]} what="ideas">
            {data && !old && !months.length ? (
              <div data-slot="notes-empty">
                <p>No ideas yet</p>
                <small>Catch one with +. It can wait here as long as it likes.</small>
              </div>
            ) : null}
            {old ? (
              <section data-slot="notes-day" data-remember="">
                <h2>
                  Remember this? <time dateTime={old.day}>{caughtDay(old.day, now)}</time>
                </h2>
                <div data-slot="ib-row" data-open="">
                  <div>
                    <IdeaTitle idea={old} onOpen={() => setOpen(old.id)} />
                    <div data-slot="ib-acts">
                      <div>
                        <Button variant="ghost" disabled={busy} onClick={() => void grow(old)}>
                          → Task
                        </Button>
                        <Button variant="ghost" onClick={() => setProject(old)}>
                          → Project
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => records.save({ id: old.id, keptDay: now })}
                        >
                          Keep
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            ) : null}
            {months.map(({ month, ideas }) => {
              const { name, year } = ideaMonthHeading(month);
              return (
                <section key={month} data-slot="notes-day">
                  <h2>
                    {name} <time dateTime={month}>{year}</time>
                  </h2>
                  {ideas.map((idea) => (
                    <div key={idea.id} data-slot="ib-row">
                      <div>
                        <IdeaTitle idea={idea} onOpen={() => setOpen(idea.id)} />
                      </div>
                    </div>
                  ))}
                </section>
              );
            })}
            {grown.length ? <Grown ideas={grown} onOpenIdea={setOpen} /> : null}
          </ListGate>
        </SecondaryScroll>
      </div>
      <IdeaSheet
        target={open ? { mode: "edit", id: open } : null}
        onOpenChange={(o) => !o && setOpen(null)}
      />
      <IdeaProject idea={project} onClose={() => setProject(null)} />
    </section>
  );
}

const caughtDay = (day: Day, now: Day) =>
  day.slice(0, 4) === now.slice(0, 4) ? dayMonth(day) : dayMonthYear(day);

/** The first line, under it one line of the rest. */
function IdeaTitle({ idea, onOpen }: { idea: Idea; onOpen: () => void }) {
  const { title, note } = splitQuickText(idea.text);
  return (
    <button type="button" data-slot="ib-title" onClick={onOpen}>
      <span data-idea-text="">
        <b>{title}</b>
        {note ? <small>{note.replace(/\s+/g, " ")}</small> : null}
      </span>
      <i aria-hidden="true">›</i>
    </button>
  );
}

/** Folded at the end of the list; a row leads to what the idea has become. */
function Grown({ ideas, onOpenIdea }: { ideas: Idea[]; onOpenIdea: (id: string) => void }) {
  const navigate = useNavigate();
  const [shown, setShown] = useState(false);
  const [task, setTask] = useState<TaskSheetTarget>(null);
  const [note, setNote] = useState<DayLogTarget>(null);
  const known = {
    tasks: useCollection("tasks").data,
    projects: useCollection("projects").data,
    habits: useCollection("habits").data,
    dayLogs: useCollection("dayLogs").data,
  };

  const lead = ({ id: ideaId, grownKind: kind, grownId: id }: Idea) => {
    const coll = kind === "project" ? "projects" : kind ? KIND_COLL[kind] : null;
    const made = coll && known[coll]?.find((r) => r.id === id);
    // What it became was deleted: the idea itself is still here
    if (!kind || !id || !made || made.deletedAt)
      return { label: null, open: () => onOpenIdea(ideaId) };
    const open = () => {
      if (kind === "task") {
        const now = today();
        const t = known.tasks?.find((r) => r.id === id);
        const day = (t?.repeat && currentOccurrence(t, now)) || t?.date || now;
        setTask({ mode: "edit", taskId: id, day });
      } else if (kind === "note") setNote({ mode: "edit", id });
      else if (kind === "habit") void navigate({ to: "/habits/$habitId", params: { habitId: id } });
      else void navigate({ to: "/projects/$projectId", params: { projectId: id } });
    };
    return { label: kind === "project" ? "Project" : KIND_NAMES[kind], open };
  };

  return (
    <section data-slot="habit-archive" aria-label="Grown">
      <button type="button" aria-expanded={shown} onClick={() => setShown((s) => !s)}>
        Grown · {ideas.length}
        <Icon name={shown ? "chevronUp" : "chevronDown"} size={16} stroke={1.55} />
      </button>
      <div data-slot="habit-ended" data-open={shown ? "" : undefined} inert={!shown}>
        <div>
          {ideas.map((idea) => {
            const { label, open } = lead(idea);
            return (
              <div key={idea.id} data-slot="ib-row" data-grown="">
                <div>
                  <button type="button" data-slot="ib-title" onClick={open}>
                    <span>{splitQuickText(idea.text).title}</span>
                    {label ? <em>{label} ›</em> : <i aria-hidden="true">›</i>}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <TaskSheet target={task} onOpenChange={(o) => !o && setTask(null)} />
      <DayLogSheet target={note} onOpenChange={(o) => !o && setNote(null)} />
    </section>
  );
}

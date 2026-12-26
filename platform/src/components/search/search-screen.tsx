// Search (#476): one field over tasks, habits, projects, ideas, project and day notes. A task, an idea
// and a day note open their sheet over the results; a habit and a project open their page, and "Back"
// returns to the same results. Matching: lib/search.ts; records: data/use-search.ts.
import { Link, useRouterState } from "@tanstack/react-router";
import {
  type ReactNode,
  useDeferredValue,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ListGate } from "~/components/cloud-notice";
import { Icon } from "~/components/icons/icon";
import { openNextOn } from "~/components/projects/use-kept-places";
import { SecondaryScroll, SecondarySky } from "~/components/shell/secondary-sky";
import { useGoBack } from "~/components/shell/use-go-back";
import type { DayLogTarget } from "~/components/today/day-logs";
import { DayLogSheet, IdeaSheet, TaskSheet } from "~/components/today/entry-sheet";
import type { TaskSheetTarget } from "~/components/today/task-sheet";
import { Round } from "~/components/ui/button";
import { Input } from "~/components/ui/field";
import type { Row } from "~/data/collections";
import { useCollection } from "~/data/use-data";
import { SEARCH_COLLS, useSearchEntries } from "~/data/use-search";
import { type Day, today } from "~/lib/dates";
import { dayMonth, dayMonthYear } from "~/lib/format";
import { PROJECT_STATUSES } from "~/lib/projects";
import { currentOccurrence, repeatLabel } from "~/lib/repeat";
import {
  search,
  SEARCH_FIRST,
  SEARCH_TITLES,
  type SearchHit,
  type SearchKind,
  searchWords,
} from "~/lib/search";

type Kept = { query: string; open: SearchKind[]; top: number };
/** What was searched, by history entry: "Back" from a result returns to it, a new opening is empty. */
const kept = new Map<string, Kept>();
const EMPTY: Kept = { query: "", open: [], top: 0 };

const dateText = (day: Day, now: Day) =>
  day.slice(0, 4) === now.slice(0, 4) ? dayMonth(day) : dayMonthYear(day);
const line = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");

export function SearchScreen() {
  const entry = useRouterState({
    select: (s) => s.location.state.__TSR_key ?? s.location.pathname,
  });
  // The entry this screen was opened on: the router moves on before the screen leaves
  const [key] = useState(entry);
  const [query, setQuery] = useState(() => kept.get(key)?.query ?? "");
  const [open, setOpen] = useState<SearchKind[]>(() => kept.get(key)?.open ?? []);
  const keep = (patch: Partial<Kept>) =>
    void kept.set(key, { ...(kept.get(key) ?? EMPTY), ...patch });

  const goBack = useGoBack("/menu");
  const [task, setTask] = useState<TaskSheetTarget>(null);
  const [note, setNote] = useState<DayLogTarget>(null);
  const [idea, setIdea] = useState<string | null>(null);

  const entries = useSearchEntries();
  const asked = useDeferredValue(query);
  const sections = useMemo(() => search(entries, asked), [entries, asked]);

  const pageRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const ready = sections.length > 0;
  const placed = useRef(false);
  useLayoutEffect(() => {
    if (!kept.get(key)?.query) inputRef.current?.focus({ preventScroll: true });
  }, [key]);
  useLayoutEffect(() => {
    const box = pageRef.current?.querySelector('[data-slot="sec-scroll"]');
    if (!box || !ready || placed.current) return;
    placed.current = true;
    box.scrollTop = kept.get(key)?.top ?? 0;
  }, [ready, key]);

  const type = (text: string) => {
    setQuery(text);
    setOpen([]);
    keep({ query: text, open: [], top: 0 });
    pageRef.current?.querySelector('[data-slot="sec-scroll"]')?.scrollTo(0, 0);
  };
  const showAll = (kind: SearchKind) => {
    const next = [...open, kind];
    setOpen(next);
    keep({ open: next });
  };

  return (
    <section ref={pageRef} aria-label="Search" data-sec-page="search">
      <SecondarySky />
      <div data-slot="sec-head">
        <Round aria-label="Back" onClick={goBack}>
          <Icon name="back" size={20} stroke={1.9} />
        </Round>
        <h1 className="sr-only">Search</h1>
        <form
          role="search"
          data-slot="search-form"
          onSubmit={(e) => {
            // "Search" on the keyboard only puts it away: the results are already there
            e.preventDefault();
            inputRef.current?.blur();
          }}
        >
          <Input
            ref={inputRef}
            data-slot="search-field"
            type="search"
            aria-label="Search"
            placeholder="Search"
            autoComplete="off"
            enterKeyHint="search"
            value={query}
            onChange={(e) => type(e.target.value)}
          />
          {query ? (
            <button
              type="button"
              data-slot="search-clear"
              aria-label="Clear"
              onClick={() => {
                type("");
                inputRef.current?.focus();
              }}
            >
              <Icon name="close" size={16} />
            </button>
          ) : null}
        </form>
      </div>
      <div data-slot="sec-panel">
        <SecondaryScroll
          onScroll={(e) => {
            const { scrollTop } = e.currentTarget;
            e.currentTarget.toggleAttribute("data-no-ptr", scrollTop > 0);
            if (placed.current) keep({ top: scrollTop });
          }}
        >
          <ListGate colls={[...SEARCH_COLLS]} what="the records">
            {sections.map(({ kind, hits }) => {
              // One more is shown rather than announced
              const all = open.includes(kind) || hits.length <= SEARCH_FIRST + 1;
              return (
                <section key={kind} data-slot="search-part" data-kind={kind}>
                  <h2>{SEARCH_TITLES[kind]}</h2>
                  <Hits
                    kind={kind}
                    hits={all ? hits : hits.slice(0, SEARCH_FIRST)}
                    onTask={setTask}
                    onNote={setNote}
                    onIdea={setIdea}
                  />
                  {all ? null : (
                    <button type="button" data-slot="search-all" onClick={() => showAll(kind)}>
                      Show all {hits.length}
                    </button>
                  )}
                </section>
              );
            })}
            {sections.length ? null : searchWords(asked).length ? (
              <div data-slot="notes-empty">
                <p>Nothing found</p>
                <small>Try another word or fewer words.</small>
              </div>
            ) : (
              <div data-slot="notes-empty">
                <small>Tasks, habits, projects, ideas and notes</small>
              </div>
            )}
          </ListGate>
        </SecondaryScroll>
      </div>
      <TaskSheet target={task} onOpenChange={(o) => !o && setTask(null)} />
      <DayLogSheet target={note} onOpenChange={(o) => !o && setNote(null)} />
      <IdeaSheet
        target={idea ? { mode: "edit", id: idea } : null}
        onOpenChange={(o) => !o && setIdea(null)}
      />
    </section>
  );
}

function Hits({
  kind,
  hits,
  onTask,
  onNote,
  onIdea,
}: {
  kind: SearchKind;
  hits: SearchHit[];
  onTask: (target: TaskSheetTarget) => void;
  onNote: (target: DayLogTarget) => void;
  onIdea: (id: string) => void;
}) {
  const now = today();
  const tasks = useById(useCollection("tasks").data);
  const habits = useById(useCollection("habits").data);
  const projects = useById(useCollection("projects").data);
  const notes = useById(useCollection("projectNotes").data);
  const logs = useById(useCollection("dayLogs").data);
  const ideas = useById(useCollection("ideas").data);
  const projectName = (id: string | null | undefined) => {
    const p = id ? projects.get(id) : undefined;
    return p && !p.deletedAt ? p.title : null;
  };

  const taskLine = (t: Row<"tasks">) =>
    line(
      t.status === "done" && "Done",
      t.repeat && t.date
        ? repeatLabel(t.repeat, t.date)
        : t.date
          ? line(dateText(t.date, now), t.time)
          : "No date",
      projectName(t.projectId),
    );

  return hits.map(({ id, title, snippet }): ReactNode => {
    if (kind === "tasks") {
      const t = tasks.get(id);
      if (!t) return null;
      const day = (t.repeat ? currentOccurrence(t, now) : null) ?? t.date ?? now;
      return (
        <button
          key={id}
          type="button"
          data-slot="search-hit"
          onClick={() => onTask({ mode: "edit", taskId: id, day })}
        >
          <Lines title={title} snippet={snippet} caption={taskLine(t)} />
        </button>
      );
    }
    if (kind === "dayLogs") {
      const l = logs.get(id);
      if (!l) return null;
      return (
        <button
          key={id}
          type="button"
          data-slot="search-hit"
          onClick={() => onNote({ mode: "edit", id })}
        >
          <Lines title={snippet} caption={line(dateText(l.day, now), l.time)} />
        </button>
      );
    }
    if (kind === "ideas") {
      const i = ideas.get(id);
      if (!i) return null;
      return (
        <button key={id} type="button" data-slot="search-hit" onClick={() => onIdea(id)}>
          <Lines
            title={title}
            snippet={snippet}
            caption={line(`Caught ${dateText(i.day, now)}`, i.grownId && "Grown")}
          />
        </button>
      );
    }
    if (kind === "habits") {
      return (
        <Link key={id} to="/habits/$habitId" params={{ habitId: id }} data-slot="search-hit">
          <Lines title={title} caption={habits.get(id)?.archived ? "Archived" : ""} />
        </Link>
      );
    }
    const n = kind === "projectNotes" ? notes.get(id) : undefined;
    const projectId = n?.projectId ?? id;
    const status = projects.get(projectId)?.status ?? "active";
    return (
      <Link
        key={id}
        to="/projects/$projectId"
        params={{ projectId }}
        data-slot="search-hit"
        onClick={() => openNextOn(n ? "history" : "project")}
      >
        {n ? (
          <Lines title={snippet} caption={line(dateText(n.date, now), projectName(projectId))} />
        ) : (
          <Lines
            title={title}
            snippet={snippet}
            caption={status === "active" ? "" : PROJECT_STATUSES[status].t}
          />
        )}
      </Link>
    );
  });
}

const useById = <T extends { id: string }>(rows: T[] | undefined) =>
  useMemo(() => new Map((rows ?? []).map((r) => [r.id, r])), [rows]);

function Lines({ title, snippet, caption }: { title: string; snippet?: string; caption: string }) {
  return (
    <>
      <b>{title}</b>
      {snippet ? <span>{snippet}</span> : null}
      {caption ? <small>{caption}</small> : null}
    </>
  );
}

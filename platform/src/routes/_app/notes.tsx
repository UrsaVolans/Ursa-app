// Browse day notes from Menu and open them in the shared note editor.
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { Icon } from "~/components/icons/icon";
import { DayLogSheet, type DayLogTarget } from "~/components/today/day-logs";
import { Round } from "~/components/ui/button";
import { collectionQuery, useCollection } from "~/data/use-data";
import { dayLabelLong } from "~/lib/format";

export const Route = createFileRoute("/_app/notes")({
  staticData: { view: "notes" },
  loader: ({ context }) => context.queryClient.prefetchQuery(collectionQuery("dayLogs")),
  component: Notes,
});

function Notes() {
  const { data, isPending } = useCollection("dayLogs");
  const [target, setTarget] = useState<DayLogTarget>(null);
  const notes = (data ?? [])
    .filter((note) => !note.deletedAt)
    .sort(
      (a, b) =>
        b.day.localeCompare(a.day) ||
        b.time.localeCompare(a.time) ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  const byDay = new Map<string, typeof notes>();
  for (const note of notes) {
    const group = byDay.get(note.day);
    if (group) group.push(note);
    else byDay.set(note.day, [note]);
  }

  return (
    <section aria-label="Notes">
      <CloudNotice colls={["dayLogs"]} />
      <div data-slot="sky">
        <div data-slot="top">
          <Round asChild aria-label="Back">
            <Link to="/menu">
              <Icon name="back" stroke={2} />
            </Link>
          </Round>
          <h1>Notes</h1>
        </div>
      </div>
      <div data-slot="panel" className="flex flex-col gap-sp-7">
        {isPending && <p role="status">Loading notes…</p>}
        {data && notes.length === 0 && <p>No day notes yet.</p>}
        {Array.from(byDay, ([day, dayNotes]) => (
          <section key={day} className="flex flex-col gap-sp-3">
            <h2 className="text-ui font-bold text-ink">
              <time dateTime={day}>
                {dayLabelLong(day)}, {day.slice(0, 4)}
              </time>
            </h2>
            <div data-slot="daynotes">
              {dayNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  data-slot="daynote"
                  onClick={() => setTarget({ mode: "edit", id: note.id })}
                >
                  <span data-slot="daylog-time">{note.time}</span>
                  <span data-slot="daynote-text">{note.text}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <DayLogSheet target={target} onOpenChange={(open) => !open && setTarget(null)} />
    </section>
  );
}

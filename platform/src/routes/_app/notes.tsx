// Notes: every day note, opened from Menu; reading and editing only. Look: styles/secondary.css.
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { Icon } from "~/components/icons/icon";
import { SecondarySky } from "~/components/shell/secondary-sky";
import { DayLogSheet, type DayLogTarget } from "~/components/today/day-logs";
import { Round } from "~/components/ui/button";
import { collectionQuery, useCollection } from "~/data/use-data";
import { today } from "~/lib/dates";
import { noteDays, noteHeading } from "~/lib/day-logs";

export const Route = createFileRoute("/_app/notes")({
  staticData: { view: "notes" },
  loader: ({ context }) => context.queryClient.prefetchQuery(collectionQuery("dayLogs")),
  component: Notes,
});

function Notes() {
  const { data, isPending } = useCollection("dayLogs");
  const [target, setTarget] = useState<DayLogTarget>(null);
  const days = noteDays(data ?? []);
  const now = today();

  return (
    <section aria-label="Notes" data-notes="">
      <SecondarySky />
      <div data-slot="notes-head">
        <Round asChild aria-label="Back">
          <Link to="/menu">
            <Icon name="back" size={20} stroke={1.9} />
          </Link>
        </Round>
        <h1>Notes</h1>
      </div>
      <div data-slot="sec-panel">
        <div
          data-slot="notes-list"
          // A pull on a scrolled list scrolls it back instead of refreshing
          onScroll={(e) =>
            e.currentTarget.toggleAttribute("data-no-ptr", e.currentTarget.scrollTop > 0)
          }
        >
          <CloudNotice colls={["dayLogs"]} />
          {isPending && (
            <p role="status" className="sr-only">
              Loading notes…
            </p>
          )}
          {data && days.length === 0 && (
            <div data-slot="notes-empty">
              <p>No notes yet</p>
              <small>Save one with +, or on Today.</small>
            </div>
          )}
          {days.map(({ day, notes }) => {
            const { name, date } = noteHeading(day, now);
            return (
              <section key={day} data-slot="notes-day">
                <h2>
                  {name} <time dateTime={day}>{date}</time>
                </h2>
                {notes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    data-slot="note-row"
                    onClick={() => setTarget({ mode: "edit", id: note.id })}
                  >
                    <time>{note.time}</time>
                    <span>{note.text}</span>
                  </button>
                ))}
              </section>
            );
          })}
        </div>
      </div>
      <DayLogSheet target={target} onOpenChange={(open) => !open && setTarget(null)} />
    </section>
  );
}

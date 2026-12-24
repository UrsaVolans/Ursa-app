// "History" of a project: notes, finished stages and work by day, newest first.
// Target: docs/design-reference.md, "Project history". Look: styles/project-screen.css.
import { Icon } from "~/components/icons/icon";
import { LinkedText, NotePhoto } from "~/components/projects/note-photo";
import { Button } from "~/components/ui/button";
import type { Day } from "~/lib/dates";
import { dayMonthYear, fmtHours } from "~/lib/format";
import { historyWorkLine, type HistoryDay } from "~/lib/project-history";
import { notePhotoIds, type ProjectNote } from "~/lib/project-notes";

export function ProjectHistoryTab({
  days,
  waiting,
  failed,
  notesOnly,
  openDays,
  pinnedId,
  onLatest,
  onNotesOnly,
  onToggleDay,
  onNew,
  onEdit,
  onPin,
  onTask,
  onPhoto,
}: {
  /** Already narrowed to the chosen view */
  days: HistoryDay[];
  /** The notes are still on their way */
  waiting: boolean;
  failed: boolean;
  notesOnly: boolean;
  openDays: ReadonlySet<Day>;
  pinnedId: string | null;
  onLatest: () => void;
  onNotesOnly: () => void;
  onToggleDay: (day: Day) => void;
  onNew: () => void;
  onEdit: (note: ProjectNote) => void;
  onPin: (note: ProjectNote) => void;
  onTask: (taskId: string, day: Day) => void;
  onPhoto: (src: string) => void;
}) {
  const empty = !days.length && !waiting && !failed;
  return (
    <>
      {empty && !notesOnly ? null : (
        <div data-slot="ph-line">
          <button type="button" onClick={onLatest}>
            Latest ↑
          </button>
          <button type="button" data-on={notesOnly ? "" : undefined} onClick={onNotesOnly}>
            {notesOnly ? "Show all" : "Notes only"}
          </button>
        </div>
      )}
      <div data-slot="ph-list" data-empty={empty ? "" : undefined}>
        {failed ? <p data-slot="ph-error">Could not load notes</p> : null}
        {empty ? (
          <div data-slot="pj-empty">
            <p>Nothing here yet</p>
            <small>Notes, finished tasks and stages of this project are kept here by day.</small>
            <Button variant="ghost" onClick={onNew}>
              + Note
            </Button>
          </div>
        ) : null}
        {days.map((d) => (
          <section key={d.day} data-slot="ph-day" data-day={d.day}>
            <h2>{dayMonthYear(d.day)}</h2>
            {d.notes.map((note) => {
              const ids = notePhotoIds(note);
              const pinned = note.id === pinnedId;
              return (
                <article key={note.id} data-slot="ph-note" data-note-id={note.id}>
                  <p>
                    <LinkedText text={note.text} />
                  </p>
                  {ids.length ? (
                    <div data-slot="ph-photos" data-one={ids.length === 1 ? "" : undefined}>
                      {ids.map((id) => (
                        <NotePhoto key={id} photoId={id} onView={onPhoto} />
                      ))}
                    </div>
                  ) : null}
                  <div data-slot="pj-acts">
                    <button type="button" onClick={() => onEdit(note)}>
                      Edit
                    </button>
                    <button type="button" onClick={() => onPin(note)}>
                      {pinned ? "Unpin" : "Pin to project"}
                    </button>
                  </div>
                </article>
              );
            })}
            {d.stages.map((s) => (
              <p key={s.id} data-slot="ph-stage">
                <i aria-hidden="true" />
                {s.title} finished
              </p>
            ))}
            {d.tasks.length ? (
              <div data-slot="ph-work" data-open={openDays.has(d.day) ? "" : undefined}>
                <button
                  type="button"
                  aria-expanded={openDays.has(d.day)}
                  onClick={() => onToggleDay(d.day)}
                >
                  <Icon name="chevronDown" size={12} stroke={1.9} />
                  {historyWorkLine(d.tasks)}
                </button>
                <div data-slot="ph-fold" inert={!openDays.has(d.day)}>
                  <div>
                    {d.tasks.map((t) => (
                      <button key={t.id} type="button" onClick={() => onTask(t.id, d.day)}>
                        <span>{t.title.trim() || "Untitled"}</span>
                        {t.minutes ? <small>{fmtHours(t.minutes)}</small> : null}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </section>
        ))}
      </div>
    </>
  );
}

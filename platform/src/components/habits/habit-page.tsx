// Page of a habit (#657): how it is kept over the year and the month. "···" opens the form, the
// archive and deleting; a day opens its sheet.
// Target: docs/design-reference.md, "Habit page". Look: styles/habit-page.css.
import { useEffect, useMemo, useRef, useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { HabitCalendar } from "~/components/habits/habit-calendar";
import { HabitDaySheet, type HabitDayTarget } from "~/components/habits/habit-day-sheet";
import { HabitMenu } from "~/components/habits/habit-menu";
import { HabitTile, habitTint } from "~/components/habits/habit-tile";
import { Icon } from "~/components/icons/icon";
import { SecondaryScroll, SecondarySky } from "~/components/shell/secondary-sky";
import { useGoBack } from "~/components/shell/use-go-back";
import { HabitSheet } from "~/components/today/entry-sheet";
import type { HabitSheetTarget } from "~/components/today/habit-sheet";
import { Round } from "~/components/ui/button";
import { useCollection } from "~/data/use-data";
import { useTodayActions } from "~/data/use-today-board";
import { today } from "~/lib/dates";
import { habitArchivedText, habitPageText } from "~/lib/habits";

/** A long caption breaks at the dots, not inside "Every day" */
const whole = (text: string) => text.replace(/(?<!·) (?!·)/g, "\u00a0");

export function HabitPage({ habitId }: { habitId: string }) {
  const habitsQ = useCollection("habits");
  const marksQ = useCollection("habitMarks");
  const spheresQ = useCollection("spheres");
  const now = today();
  const { setMark } = useTodayActions(now);
  const goBack = useGoBack("/menu");
  const [sheet, setSheet] = useState<HabitSheetTarget>(null);
  const [target, setTarget] = useState<HabitDayTarget>(null);

  const found = (habitsQ.data ?? []).find((h) => h.id === habitId && !h.deletedAt);
  // A deleted habit stays on the page while it closes
  const [known, setKnown] = useState(found);
  if (found && found !== known) setKnown(found);
  const habit = found ?? known;
  const marks = useMemo(
    () => new Map((marksQ.data ?? []).filter((m) => m.habitId === habitId).map((m) => [m.id, m])),
    [marksQ.data, habitId],
  );

  // Deleted here or on another device: back to the previous screen
  const seen = useRef(false);
  useEffect(() => {
    if (found) seen.current = true;
    else if (seen.current && habitsQ.data) {
      seen.current = false;
      goBack();
    }
  }, [found, habitsQ.data, goBack]);

  const spheres = (habit?.sphereIds ?? []).flatMap((id) => {
    const s = (spheresQ.data ?? []).find((x) => x.id === id && !x.deletedAt);
    return s ? [s] : [];
  });

  return (
    <section
      aria-label="Habit"
      data-sec-page="habit"
      data-tint=""
      style={habit ? habitTint(habit.color) : undefined}
    >
      <SecondarySky />
      <div data-slot="sec-head">
        <Round aria-label="Back" onClick={goBack}>
          <Icon name="back" size={20} stroke={1.9} />
        </Round>
        {habit ? (
          <HabitMenu
            className="mr-sp-3"
            habit={habit}
            onEdit={() => setSheet({ mode: "edit", habitId, day: now })}
          >
            <Round aria-label="More">
              <Icon name="more" size={20} />
            </Round>
          </HabitMenu>
        ) : null}
      </div>
      <div data-slot="habit-title">
        {habit ? (
          <>
            <HabitTile icon={habit.icon} size={24} />
            <div>
              <h1>{habit.title.trim() || "Untitled"}</h1>
              <p>
                {spheres[0] ? (
                  <i style={{ background: spheres[0].color }} aria-hidden="true" />
                ) : null}
                <span>
                  {[
                    spheres.map((s) => s.title.trim() || "Untitled").join(", "),
                    whole(habitPageText(habit)),
                    habit.archived ? whole(habitArchivedText(habit)) : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </p>
            </div>
          </>
        ) : null}
      </div>
      <div data-slot="sec-panel">
        <SecondaryScroll>
          <CloudNotice colls={["habits", "habitMarks", "spheres"]} />
          {habit ? (
            <HabitCalendar
              habit={habit}
              marks={marks}
              todayDay={now}
              onDay={(day) => setTarget({ habit, day })}
            />
          ) : null}
        </SecondaryScroll>
      </div>
      <HabitSheet target={sheet} onOpenChange={(o) => !o && setSheet(null)} />
      <HabitDaySheet
        target={target}
        marks={marks}
        onSave={setMark}
        onOpenChange={(o) => !o && setTarget(null)}
      />
    </section>
  );
}

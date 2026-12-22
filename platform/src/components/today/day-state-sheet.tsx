// Lightweight Day state check-in sheet (#537): calm mood word and 1–10 energy level for a day.
// Saves immediately on tap; tapping the active choice clears it.
import { Sheet } from "~/components/ui/sheet";
import { useCollection, useRecords } from "~/data/use-data";
import { type Day, today } from "~/lib/dates";
import { ENERGY_STOPS, MOOD_WORDS, type MoodWord } from "~/lib/day-state";
import { dayLabel } from "~/lib/format";

export function DayStateSheet({
  day,
  onOpenChange,
}: {
  day: Day | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={day !== null} onOpenChange={onOpenChange} title="Day state">
      {day ? <DayStateBody key={day} day={day} /> : null}
    </Sheet>
  );
}

function DayStateBody({ day }: { day: Day }) {
  const now = today();
  const { data: diary } = useCollection("diary");
  const { save } = useRecords("diary");
  const entry = (diary ?? []).find((d) => !d.deletedAt && d.day === day);
  const mood = entry?.moodLabel ?? null;
  const energy = entry?.energy ?? null;

  const dateText = day === now ? "Today" : dayLabel(day, now);

  const pickMood = (word: MoodWord) => {
    const next = mood === word ? null : word;
    save({ id: day, day, moodLabel: next });
  };

  const pickEnergy = (stop: number) => {
    const next = energy === stop ? null : stop;
    save({ id: day, day, energy: next });
  };

  return (
    <div data-slot="daystate-sheet" data-day={day}>
      <p data-slot="daystate-date">{dateText}</p>

      <div data-slot="daystate-group">
        <span data-slot="daystate-label">Mood</span>
        <div data-slot="daystate-moods" role="group" aria-label="Mood">
          {MOOD_WORDS.map((word) => (
            <button
              key={word}
              type="button"
              aria-pressed={mood === word}
              onClick={() => pickMood(word)}
            >
              {word}
            </button>
          ))}
        </div>
      </div>

      <div data-slot="daystate-group">
        <div data-slot="daystate-head">
          <span data-slot="daystate-label">Energy</span>
          {energy != null ? <span data-slot="daystate-val">{energy} / 10</span> : null}
        </div>
        <div data-slot="daystate-energy" role="group" aria-label="Energy">
          {ENERGY_STOPS.map((stop) => (
            <button
              key={stop}
              type="button"
              aria-pressed={energy === stop}
              onClick={() => pickEnergy(stop)}
            >
              {stop}
            </button>
          ))}
        </div>
        <div data-slot="daystate-ends" aria-hidden="true">
          <span>Low</span>
          <span>High</span>
        </div>
      </div>
    </div>
  );
}

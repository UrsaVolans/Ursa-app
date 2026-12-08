import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { DayStrip } from "~/components/today/day-strip";
import { TodayHeader } from "~/components/today/today-header";
import { type Day, today } from "~/lib/dates";

// «Сегодня»: шапка и полоса дней (П5.3). Части дня и карточки — П5.4.
export const Route = createFileRoute("/_app/")({
  staticData: { view: "today" },
  component: Today,
});

function Today() {
  const [selected, setSelected] = useState<Day>(() => today());
  const [motionNonce, setMotionNonce] = useState(0);
  const now = today();

  const selectDay = useCallback((day: Day, opts?: { pop?: boolean }) => {
    setSelected(day);
    if (opts?.pop) setMotionNonce((n) => n + 1);
  }, []);

  return (
    <section aria-label="Сегодня">
      <TodayHeader
        selected={selected}
        today={now}
        onBackToday={() => selectDay(now, { pop: true })}
      />
      <DayStrip selected={selected} motionNonce={motionNonce} onSelect={selectDay} />
    </section>
  );
}

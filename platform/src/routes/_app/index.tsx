import { createFileRoute } from "@tanstack/react-router";
import { today } from "~/lib/dates";
import { MONTHS } from "~/lib/format";

// «Сегодня» — заглушка каркаса (П5.1). Шапка, полоса дней и дела — П5.3, П5.4.
export const Route = createFileRoute("/_app/")({
  staticData: { view: "today" },
  component: Today,
});

function Today() {
  const month = MONTHS[Number(today().slice(5, 7)) - 1];
  return (
    <section aria-label="Сегодня">
      <div data-slot="top">
        <h1>
          <span>{month}</span>
        </h1>
      </div>
    </section>
  );
}

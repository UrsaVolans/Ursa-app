// «Все привычки» и архив (11.3, #6): открываются кнопкой внизу фильтра «Привычки» на «Сегодня».
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { HabitList } from "~/components/habits/habit-list";
import { Icon } from "~/components/icons/icon";
import { HabitSheet, type HabitSheetTarget } from "~/components/today/habit-sheet";
import { Round } from "~/components/ui/button";
import { toast } from "~/components/ui/toast";
import { collectionQuery, useCollection, useRecords } from "~/data/use-data";
import { today } from "~/lib/dates";
import { habitArchiveFields, type HabitRecord } from "~/lib/habits";

export const Route = createFileRoute("/_app/habits/")({
  staticData: { view: "habits" },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.prefetchQuery(collectionQuery("habits")),
      context.queryClient.prefetchQuery(collectionQuery("projects")),
    ]),
  component: Habits,
});

function Habits() {
  const { data: habitsData } = useCollection("habits");
  const { data: projectsData } = useCollection("projects");
  const { save, cloud } = useRecords("habits");
  const [sheet, setSheet] = useState<HabitSheetTarget>(null);

  // Тап по привычке — пока шторка правки; страница привычки — шаг 11.4.
  const open = (h: HabitRecord) => setSheet({ mode: "edit", habitId: h.id, day: today() });
  const create = () => setSheet({ mode: "new", day: today(), part: "any" });

  // «Вернуть» — то же, что выключить «В архив» в шторке.
  const restore = (h: HabitRecord) => {
    if (!cloud.ok) {
      toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
      return;
    }
    save({ id: h.id, ...habitArchiveFields(h, false, h.startDate) });
    toast("Привычка вернулась из архива");
  };

  return (
    <section aria-label="Все привычки">
      <CloudNotice colls={["habits", "projects"]} />
      <div data-slot="top">
        <Round asChild aria-label="Назад">
          <Link to="/">
            <Icon name="back" stroke={2} />
          </Link>
        </Round>
        <h1>Все привычки</h1>
      </div>
      <HabitList
        habits={habitsData ?? []}
        projects={projectsData ?? []}
        onOpen={open}
        onNew={create}
        onRestore={restore}
      />
      <HabitSheet target={sheet} onOpenChange={(o) => !o && setSheet(null)} />
    </section>
  );
}

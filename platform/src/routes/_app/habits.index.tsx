// «Все привычки» и архив (11.3, #6): открываются из «Меню» (#332) и кнопкой внизу фильтра
// «Привычки» на «Сегодня»; «Назад» возвращает туда, откуда пришли.
import {
  Link,
  createFileRoute,
  useCanGoBack,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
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

  // Тап по привычке — её страница (11.4); настройки там, в «…».
  const navigate = useNavigate();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const open = (h: HabitRecord) =>
    void navigate({ to: "/habits/$habitId", params: { habitId: h.id } });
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
      {/* sky и panel — опоры темы D (theme-d.css); в темах A–C обычные блоки */}
      <div data-slot="sky">
        <div data-slot="top">
          <Round asChild aria-label="Назад">
            {/* Открыли адрес сразу — обычная ссылка на «Сегодня» */}
            <Link
              to="/"
              onClick={(e) => {
                if (!canGoBack) return;
                e.preventDefault();
                router.history.back();
              }}
            >
              <Icon name="back" stroke={2} />
            </Link>
          </Round>
          <h1>Все привычки</h1>
        </div>
      </div>
      <div data-slot="panel">
        <HabitList
          habits={habitsData ?? []}
          projects={projectsData ?? []}
          onOpen={open}
          onNew={create}
          onRestore={restore}
        />
      </div>
      <HabitSheet target={sheet} onOpenChange={(o) => !o && setSheet(null)} />
    </section>
  );
}

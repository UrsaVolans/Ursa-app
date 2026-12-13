// Каркас приложения (П5.1, #189): колонка шириной с телефон, разделы, нижняя панель,
// «потянуть вниз». Образец — app/index.html, app/js/nav.js, app/css/base.css.
// Открытый экран — это адрес страницы, поэтому после перезагрузки он тот же (#55),
// а запуск с иконки на экране «Домой» открывает «Сегодня» (start_url — «/»).
// Первый запуск «С чего начнём» (П5.2) — здесь, как boot.js: на любом разделе.
import { useVariant } from "~/components/settings/use-variant";
import { Outlet, createFileRoute, useMatches } from "@tanstack/react-router";
import { useState } from "react";
import { OnboardGate } from "~/components/spheres/onboard";
import { NavDock } from "~/components/shell/nav";
import { PullRefresh } from "~/components/shell/pull-refresh";
import { TimerPill } from "~/components/shell/timer";
import { collectionQuery } from "~/data/use-data";

export const Route = createFileRoute("/_app")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.prefetchQuery(collectionQuery("spheres")),
      context.queryClient.prefetchQuery(collectionQuery("settings")),
    ]),
  component: Shell,
});

/** Раздел по адресу: экран проекта — свой раздел, но в панели подсвечены «Проекты». */
function useView(): string {
  const matches = useMatches();
  return matches.at(-1)?.staticData?.view ?? "today";
}

// «Потянуть вниз» работает везде, кроме «Дневника» (как PTR_VIEWS в прототипе) и «Сегодня»:
// там тот же жест открывает сводку дня, а данные обновляются сами (решение Марины 13.12)
const PULL_VIEWS = new Set(["habits", "habit", "projects", "project", "spheres", "sphere"]);

function Shell() {
  const view = useView();
  const [frostBack] = useVariant("frostBack");
  // Анимацию появления не запускаем при первом показе после загрузки (#86):
  // она включается с первого перехода в другой раздел и остаётся включённой.
  const [prev, setPrev] = useState(view);
  const [moved, setMoved] = useState(false);
  if (prev !== view) {
    setPrev(view);
    setMoved(true);
  }

  return (
    <>
      <PullRefresh enabled={PULL_VIEWS.has(view)} />
      <main data-slot="app" data-back={frostBack}>
        <div key={view} data-slot="view" {...(moved ? { "data-enter": "" } : {})}>
          <Outlet />
        </div>
      </main>
      <TimerPill />
      <NavDock />
      <OnboardGate />
    </>
  );
}

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    /** Раздел приложения — для появления и «потянуть вниз» */
    view?: "today" | "habits" | "habit" | "projects" | "project" | "spheres" | "sphere" | "diary";
  }
}

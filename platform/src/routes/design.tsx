import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { SKINS, type Skin } from "~/lib/skin";
import { cn } from "~/lib/utils";

// Страница-образец дизайн-системы (П3): все токены во всех трёх темах.
// Марина сравнивает её с прототипом. Адрес — /design, только после входа.
export const Route = createFileRoute("/design")({
  head: () => ({ meta: [{ title: "Образцы · Ursa App" }] }),
  component: DesignPage,
});

// Классы пишем целиком (а не собираем из кусочков) — так Tailwind их находит.
const COLORS: [string, string][] = [
  ["ink", "bg-ink"],
  ["ink2", "bg-ink2"],
  ["ink3", "bg-ink3"],
  ["ink4", "bg-ink4"],
  ["line", "bg-line"],
  ["chip", "bg-chip"],
  ["gray-soft", "bg-gray-soft"],
  ["soft", "bg-soft"],
  ["card", "bg-card"],
  ["note", "bg-note"],
  ["sel", "bg-sel"],
  ["sel-strong", "bg-sel-strong"],
  ["accent", "bg-accent"],
  ["danger", "bg-danger"],
  ["danger-soft", "bg-danger-soft"],
  ["danger-fill", "bg-danger-fill"],
  ["late", "bg-late"],
  ["st-done", "bg-st-done"],
  ["st-done-bg", "bg-st-done-bg"],
  ["st-done-line", "bg-st-done-line"],
  ["st-frozen", "bg-st-frozen"],
  ["st-frozen-bg", "bg-st-frozen-bg"],
  ["st-frozen-line", "bg-st-frozen-line"],
  ["st-cancelled-bg", "bg-st-cancelled-bg"],
  ["st-cancelled-line", "bg-st-cancelled-line"],
  ["notice-bg", "bg-notice-bg"],
];

const SPHERES = [
  "bg-sphere-1",
  "bg-sphere-2",
  "bg-sphere-3",
  "bg-sphere-4",
  "bg-sphere-5",
  "bg-sphere-6",
  "bg-sphere-7",
  "bg-sphere-8",
  "bg-sphere-9",
  "bg-sphere-10",
];

const TEXT: [string, string, string][] = [
  ["display", "50", "text-display font-light"],
  ["title", "28", "text-title font-extrabold"],
  ["h2", "20", "text-h2 font-bold"],
  ["h3", "18", "text-h3 font-bold"],
  ["input", "16", "text-input"],
  ["body", "15", "text-body"],
  ["ui", "14", "text-ui"],
  ["small", "13", "text-small"],
  ["tiny", "11", "text-tiny"],
];

const WEIGHTS: [string, string][] = [
  ["300", "font-light"],
  ["400", "font-normal"],
  ["600", "font-semibold"],
  ["700", "font-bold"],
  ["800", "font-extrabold"],
];

const RADII: [string, string, string][] = [
  ["xs", "10", "rounded-xs"],
  ["sm", "14", "rounded-sm"],
  ["md", "18", "rounded-md"],
  ["card", "24", "rounded-card"],
  ["sheet", "28", "rounded-sheet"],
  ["pill", "999", "rounded-pill"],
];

const SPACES: [string, string, string][] = [
  ["sp-1", "2", "w-sp-1"],
  ["sp-2", "4", "w-sp-2"],
  ["sp-3", "6", "w-sp-3"],
  ["sp-4", "8", "w-sp-4"],
  ["sp-5", "10", "w-sp-5"],
  ["sp-6", "12", "w-sp-6"],
  ["sp-7", "16", "w-sp-7"],
  ["sp-8", "20", "w-sp-8"],
  ["sp-9", "24", "w-sp-9"],
  ["sp-10", "32", "w-sp-10"],
];

const BUTTONS: [string, string, string][] = [
  ["btn-m", "40", "size-btn-m"],
  ["btn-l", "48", "size-btn-l"],
  ["nav-btn", "56", "size-nav-btn"],
  ["btn-xl", "60", "size-btn-xl"],
];

function DesignPage() {
  return (
    <main className="mx-auto max-w-app-width px-sp-8 py-sp-9">
      <h1 className="m-0 text-title font-extrabold">Образцы</h1>
      <p className="text-body text-ink2">
        Токены дизайн-системы во всех трёх темах. Значения — один в один из прототипа.
      </p>
      {SKINS.map((s) => (
        <SkinPanel key={s} skin={s} />
      ))}
    </main>
  );
}

function SkinPanel({ skin }: { skin: Skin }) {
  return (
    <section
      data-skin={skin}
      className="mt-sp-9 rounded-sheet border border-edge bg-app p-sp-8 text-ink"
    >
      <h2 className="m-0 text-h2 font-extrabold">Тема {skin}</h2>

      <Block title="Карточка, тень, таблетка, круглая кнопка">
        <div className="rounded-card border border-edge bg-card px-sp-8 py-sp-7 shadow-card">
          <div className="text-h3 font-bold">Карточка</div>
          <div className="text-small text-ink3">bg-card · rounded-card · shadow-card</div>
        </div>
        <div className="mt-sp-6 flex items-center gap-sp-5">
          <span className="flex h-btn-l items-center gap-sp-4 rounded-pill bg-soft px-sp-7 font-bold shadow-card">
            Таблетка
          </span>
          <span className="grid size-btn-l place-items-center rounded-pill bg-soft shadow-card">
            ↶
          </span>
          <span className="grid size-btn-l place-items-center rounded-pill bg-sel-strong text-white">
            ✓
          </span>
        </div>
      </Block>

      <Block title="Цвета">
        <div className="grid grid-cols-3 gap-sp-4">
          {COLORS.map(([name, cls]) => (
            <div key={name} className="flex items-center gap-sp-3">
              <span className={cn("size-btn-m flex-none rounded-pill border border-chip", cls)} />
              <span className="text-tiny text-ink2">{name}</span>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Цвета сфер">
        <div className="flex flex-wrap gap-sp-4">
          {SPHERES.map((cls) => (
            <span key={cls} className={cn("size-btn-m rounded-pill", cls)} />
          ))}
        </div>
      </Block>

      <Block title="Текст">
        {TEXT.map(([name, px, cls]) => (
          <div key={name} className="flex items-baseline gap-sp-5">
            <span className="w-btn-xl flex-none text-tiny text-ink3">
              {name} {px}
            </span>
            <span className={cls}>Утро 4ч 52м</span>
          </div>
        ))}
        <div className="mt-sp-4 flex flex-wrap gap-sp-6 text-body">
          {WEIGHTS.map(([w, cls]) => (
            <span key={w} className={cls}>
              Ursa {w}
            </span>
          ))}
        </div>
        <div className="mt-sp-4 flex gap-sp-6 text-body">
          <span className="text-ink">ink</span>
          <span className="text-ink2">ink2</span>
          <span className="text-ink3">ink3</span>
          <span className="text-ink4">ink4</span>
          <span className="text-late">late</span>
          <span className="text-danger">danger</span>
        </div>
      </Block>

      <Block title="Скругления">
        <div className="flex flex-wrap gap-sp-5">
          {RADII.map(([name, px, cls]) => (
            <div key={name} className="text-center">
              <div className={cn("size-btn-xl border border-line bg-card", cls)} />
              <div className="text-tiny text-ink3">
                {name} {px}
              </div>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Отступы">
        {SPACES.map(([name, px, cls]) => (
          <div key={name} className="flex items-center gap-sp-5">
            <span className="w-btn-xl flex-none text-tiny text-ink3">
              {name} {px}
            </span>
            <span className={cn("h-sp-4 bg-sel", cls)} />
          </div>
        ))}
      </Block>

      <Block title="Круглые кнопки">
        <div className="flex items-end gap-sp-6">
          {BUTTONS.map(([name, px, cls]) => (
            <div key={name} className="text-center">
              <div className={cn("rounded-pill bg-soft shadow-card", cls)} />
              <div className="text-tiny text-ink3">
                {name} {px}
              </div>
            </div>
          ))}
        </div>
      </Block>
    </section>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-sp-8">
      <h3 className="mt-0 mb-sp-4 text-ui font-extrabold text-ink2">{title}</h3>
      {children}
    </div>
  );
}

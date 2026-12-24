import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { cn } from "~/lib/utils";
import { ComponentsDemo } from "./-design-components";
import { IconsDemo } from "./-design-icons";

// Design-system showcase page (P3, P3.1, P3.2): Night Glass components, icons, and tokens.
// Accessible at /design only after signing in.
export const Route = createFileRoute("/design")({
  head: () => ({ meta: [{ title: "Samples · Ursa App" }] }),
  component: DesignPage,
});

// Write full Tailwind class names verbatim (never assemble dynamically) so Tailwind detects them.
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
  ["goal", "bg-goal"],
  ["danger", "bg-danger"],
  ["danger-soft", "bg-danger-soft"],
  ["late", "bg-late"],
  ["st-done", "bg-st-done"],
  ["st-done-bg", "bg-st-done-bg"],
  ["st-done-line", "bg-st-done-line"],
  ["st-frozen", "bg-st-frozen"],
  ["st-frozen-bg", "bg-st-frozen-bg"],
  ["st-frozen-line", "bg-st-frozen-line"],
  ["st-cancelled-bg", "bg-st-cancelled-bg"],
  ["st-cancelled-line", "bg-st-cancelled-line"],
  ["st-closed", "bg-st-closed"],
  ["st-closed-bg", "bg-st-closed-bg"],
  ["st-closed-line", "bg-st-closed-line"],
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
  ["display", "44", "text-display font-light"],
  ["title", "24", "text-title font-bold tracking-[-0.015em]"],
  ["h2", "18", "text-h2 font-bold tracking-[-0.015em]"],
  ["h3", "16", "text-h3 font-bold tracking-[-0.015em]"],
  ["input", "16", "text-input"],
  ["body", "14", "text-body font-medium"],
  ["ui", "13", "text-ui"],
  ["small", "12", "text-small"],
  ["tiny", "11", "text-tiny"],
];

const WEIGHTS: [string, string][] = [
  ["300", "font-light"],
  ["400", "font-normal"],
  ["500", "font-medium"],
  ["600", "font-semibold"],
  ["700", "font-bold"],
];

const RADII: [string, string, string][] = [
  ["xs", "10", "rounded-xs"],
  ["sm", "14", "rounded-sm"],
  ["md", "18", "rounded-md"],
  ["card", "18 / 10", "rounded-card"],
  ["ctl", "14 / 10", "rounded-ctl"],
  ["thumb", "12 / 8", "rounded-thumb"],
  ["menu", "17 / 10", "rounded-menu"],
  ["sheet", "26 / 16", "rounded-sheet"],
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
  ["btn-s", "32", "size-btn-s"],
  ["btn-m", "40", "size-btn-m"],
  ["btn-l", "44", "size-btn-l"],
  ["btn-xl", "60", "size-btn-xl"],
];

function DesignPage() {
  return (
    <main data-slot="app" className="text-ink">
      <div data-slot="sky">
        <div data-slot="top">
          <h1>Samples</h1>
        </div>
        <p className="mt-sp-4 mb-0 text-body text-ink2">
          Design-system components, icons, and tokens in Theme D “Night Glass”.
        </p>
      </div>

      <section data-slot="panel">
        <h2 className="m-0 text-h2 font-bold tracking-[-0.015em]">Theme D · Night Glass</h2>

        <Block title="Components">
          <ComponentsDemo />
        </Block>

        <Block title="Icons">
          <IconsDemo />
        </Block>

        <Block title="Colors">
          <div className="grid grid-cols-3 gap-sp-4">
            {COLORS.map(([name, cls]) => (
              <div key={name} className="flex items-center gap-sp-3">
                <span className={cn("size-btn-m flex-none rounded-pill border border-chip", cls)} />
                <span className="text-tiny text-ink2">{name}</span>
              </div>
            ))}
          </div>
        </Block>

        <Block title="Sphere colors">
          <div className="flex flex-wrap gap-sp-4">
            {SPHERES.map((cls) => (
              <span key={cls} className={cn("size-btn-m rounded-pill", cls)} />
            ))}
          </div>
        </Block>

        <Block title="Text">
          {TEXT.map(([name, px, cls]) => (
            <div key={name} className="flex items-baseline gap-sp-5">
              <span className="w-btn-xl flex-none text-tiny text-ink3">
                {name} {px}
              </span>
              <span className={cls}>Morning 4h 52m</span>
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

        <Block title="Corner radii">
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

        <Block title="Spacing">
          {SPACES.map(([name, px, cls]) => (
            <div key={name} className="flex items-center gap-sp-5">
              <span className="w-btn-xl flex-none text-tiny text-ink3">
                {name} {px}
              </span>
              <span className={cn("h-sp-4 bg-sel", cls)} />
            </div>
          ))}
        </Block>

        <Block title="Round buttons">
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
    </main>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-sp-8">
      <h3 className="mt-0 mb-sp-4 text-ui font-bold text-ink2">{title}</h3>
      {children}
    </div>
  );
}

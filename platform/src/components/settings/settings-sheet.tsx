// Settings sheet over Menu (#661): Personalisation, Data & access and Sign out, with the pages
// "Menu items" and "Task notes" inside the same sheet. A choice works at once, nothing is saved.
// Target: docs/design-reference.md, "Settings", "Menu items", "Task notes"; styles in settings.css.
import { useNavigate } from "@tanstack/react-router";
import { Dialog } from "radix-ui";
import { type ReactNode, useState, useSyncExternalStore } from "react";
import { Icon } from "~/components/icons/icon";
import { Button } from "~/components/ui/button";
import { Segmented } from "~/components/ui/segmented";
import { SheetBody, SheetFrame } from "~/components/ui/sheet";
import { Switch } from "~/components/ui/switch";
import { useCloud, useCollection, useRecords } from "~/data/use-data";
import { MENU_GROUPS, MENU_ITEM_CATALOG } from "~/lib/menu-visibility";
import {
  MOVING_LIGHT_EVENT,
  SKINS,
  SKIN_LABELS,
  type Skin,
  applyMovingLight,
  applySkin,
  readMovingLight,
  resolveSkin,
} from "~/lib/skin";
import { VARIANTS } from "~/lib/variants";
import { TaskNotesPage } from "./task-notes-page";
import { useHiddenMenu } from "./use-menu-visibility";
import { useVariant } from "./use-variant";

type Page = "main" | "items" | "notes";

const TITLES: Record<Page, string> = {
  main: "Settings",
  items: "Menu items",
  notes: "Task notes",
};

export function SettingsSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [page, setPage] = useState<Page>("main");
  const [wasOpen, setWasOpen] = useState(open);
  // Every opening starts at the list; while the sheet leaves, its page stays
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setPage("main");
  }

  return (
    <SheetFrame open={open} onOpenChange={onOpenChange} className="set-sheet" split>
      <div data-grab data-slot="set-head">
        {page === "main" ? null : (
          <button type="button" data-slot="set-back" onClick={() => setPage("main")}>
            ‹ Back
          </button>
        )}
        <Dialog.Title asChild>
          <h3 data-slot="sheet-title">{TITLES[page]}</h3>
        </Dialog.Title>
        <Dialog.Close asChild>
          <button type="button" data-slot="set-done">
            Done
          </button>
        </Dialog.Close>
      </div>
      <div data-slot="set-pages" data-page={page}>
        <Pane name="main" page={page}>
          <MainPage onPage={setPage} />
        </Pane>
        <Pane name="items" page={page}>
          <MenuItemsPage />
        </Pane>
        <Pane name="notes" page={page}>
          <TaskNotesPage />
        </Pane>
      </div>
    </SheetFrame>
  );
}

/** One page of the sheet with its own scroll, so the list keeps its place behind a page. */
function Pane({ name, page, children }: { name: Page; page: Page; children: ReactNode }) {
  return (
    <SheetBody data-pane={name} data-on={name === page ? "" : undefined}>
      {children}
    </SheetBody>
  );
}

function subscribeMovingLight(listener: () => void) {
  window.addEventListener(MOVING_LIGHT_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(MOVING_LIGHT_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

const REDUCED = "(prefers-reduced-motion: reduce)";
function subscribeReduced(listener: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}
const readReduced = () => window.matchMedia(REDUCED).matches;

/** A change of theme crossfades (styles in settings.css); with Reduce Motion it is instant. */
function crossfade(change: () => void) {
  if (!document.startViewTransition || readReduced()) return change();
  document.startViewTransition(change);
}

function MainPage({ onPage }: { onPage: (page: Page) => void }) {
  const navigate = useNavigate();
  const cloud = useCloud(["settings"]);
  const rows = useCollection("settings").data;
  const { save } = useRecords("settings");
  const [picked, setPicked] = useState<Skin | null>(null);
  const moving = useSyncExternalStore(subscribeMovingLight, readMovingLight, () => true);
  const reduced = useSyncExternalStore(subscribeReduced, readReduced, () => false);
  const { hidden } = useHiddenMenu();
  const [noteMode] = useVariant("taskNotes");

  const stored = rows?.find((r) => r.id === "main")?.theme;
  const skin: Skin =
    picked ??
    resolveSkin(
      stored ??
        (typeof document !== "undefined" ? document.documentElement.dataset.skin : undefined),
    );

  function chooseSkin(next: Skin) {
    if (next === skin) return;
    setPicked(next);
    crossfade(() => applySkin(next));
    if (cloud.ok) save({ id: "main", theme: next }, { label: "Theme" });
  }

  const shown = MENU_ITEM_CATALOG.length - hidden.size;
  const noteLabel = VARIANTS.taskNotes.options.find((o) => o.value === noteMode)!.label;

  return (
    <>
      <h4 data-slot="set-group">Personalisation</h4>
      <div data-slot="set-block">
        <div data-slot="set-theme">
          <span>Theme</span>
          <Segmented
            label="Theme"
            options={SKINS.map((value) => ({ value, label: SKIN_LABELS[value] }))}
            value={skin}
            onChange={chooseSkin}
          />
        </div>
        <div data-slot="set-row" data-tall="">
          <span>
            Moving light<small>Clouds and light drift slowly</small>
          </span>
          <Switch
            aria-label="Moving light"
            checked={moving && !reduced}
            disabled={reduced}
            onChange={applyMovingLight}
          />
        </div>
        <Row
          title="Menu items"
          value={`${shown} of ${MENU_ITEM_CATALOG.length}`}
          onClick={() => onPage("items")}
        />
        <Row title="Task notes" value={noteLabel} onClick={() => onPage("notes")} />
      </div>

      <h4 data-slot="set-group">Data & access</h4>
      <div data-slot="set-block">
        <Row title="Data" value="Export & import" onClick={() => void navigate({ to: "/data" })} />
        <Row
          title="Agents"
          value="Manage access"
          onClick={() => void navigate({ to: "/agents" })}
        />
      </div>

      <form method="post" action="/logout">
        <button type="submit" data-slot="set-signout">
          Sign out
        </button>
      </form>
    </>
  );
}

function Row({ title, value, onClick }: { title: string; value: string; onClick: () => void }) {
  return (
    <button type="button" data-slot="set-row" onClick={onClick}>
      <span>{title}</span>
      <span data-slot="set-value">
        {value}
        <Icon name="chevronRight" size={15} stroke={1.8} />
      </span>
    </button>
  );
}

function MenuItemsPage() {
  const { hidden, hiddenCount, toggle, showAll } = useHiddenMenu();
  return (
    <div data-slot="menu-items">
      <p data-slot="set-text">Choose what appears in Menu. Hiding an item keeps its data.</p>
      {MENU_GROUPS.map((group) => (
        <div key={group}>
          <h4 data-slot="set-group">{group}</h4>
          <div data-slot="set-block">
            {MENU_ITEM_CATALOG.filter((item) => item.group === group).map((item) => (
              <div key={item.id} data-slot="set-row" data-small="">
                <span>{item.label}</span>
                <Switch
                  aria-label={item.label}
                  checked={!hidden.has(item.id)}
                  onChange={() => toggle(item.id)}
                />
              </div>
            ))}
          </div>
        </div>
      ))}
      <Button variant="ghost" disabled={hiddenCount === 0} onClick={showAll}>
        Show all
      </Button>
    </div>
  );
}

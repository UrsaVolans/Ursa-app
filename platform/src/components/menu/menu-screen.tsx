// "Меню" (Menu) screen (#332): 2×3 tile grid with header matching Projects / Spheres.
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import type { PickIconName, UiIconName } from "~/components/icons/paths";
import { InboxSheet } from "~/components/today/inbox-sheet";
import { TaskSheet, type TaskSheetTarget } from "~/components/today/task-sheet";
import { Card } from "~/components/ui/card";
import { type Day, today } from "~/lib/dates";
import type { BoardTask } from "~/lib/today-board";
import { cn } from "~/lib/utils";

type MenuIcon = { kind: "ui"; name: UiIconName } | { kind: "pick"; name: PickIconName };

type MenuTile =
  | {
      id: string;
      label: string;
      icon: MenuIcon;
      action: "habits" | "inbox";
    }
  | {
      id: string;
      label: string;
      icon: MenuIcon;
      soon: true;
    };

const TILES: MenuTile[] = [
  { id: "habits", label: "Привычки", icon: { kind: "ui", name: "repeat" }, action: "habits" },
  { id: "inbox", label: "Входящие", icon: { kind: "ui", name: "inbox" }, action: "inbox" },
  { id: "purchases", label: "Покупки", icon: { kind: "pick", name: "cart" }, soon: true },
  { id: "events", label: "События", icon: { kind: "pick", name: "calendar" }, soon: true },
  { id: "medicine", label: "Медицина", icon: { kind: "pick", name: "pill" }, soon: true },
  { id: "diary", label: "Дневник", icon: { kind: "ui", name: "diary" }, soon: true },
];

const TILE_LOOK =
  "flex min-h-btn-xl flex-col items-center justify-center gap-sp-3 rounded-card border border-edge bg-card px-sp-8 py-sp-7 text-center shadow-lift";

function TileIcon({ icon }: { icon: MenuIcon }) {
  if (icon.kind === "ui") return <Icon name={icon.name} size={28} stroke={1.8} />;
  return <PickIcon name={icon.name} size={28} stroke={1.8} />;
}

export function MenuScreen() {
  const [inboxOpen, setInboxOpen] = useState(false);
  const [sheet, setSheet] = useState<TaskSheetTarget>(null);
  const now = today();

  const openInboxAdd = () => {
    setInboxOpen(false);
    setSheet({ mode: "new", day: now, part: "any", date: null, from: "inbox" });
  };
  const openInboxEdit = (task: BoardTask) => {
    setInboxOpen(false);
    setSheet({
      mode: "edit",
      taskId: task.id,
      day: (task.date as Day | null) || now,
      from: "inbox",
    });
  };

  return (
    <section aria-label="Меню">
      {/* sky and panel anchor Theme D (theme-d.css); plain wrappers in theme A */}
      <div data-slot="sky">
        <div data-slot="top">
          <h1>Меню</h1>
        </div>
      </div>

      <div data-slot="panel">
        <div data-slot="menu-grid" className="mt-sp-8 grid grid-cols-2 gap-sp-5">
          {TILES.map((tile) => {
            const body = (
              <>
                <TileIcon icon={tile.icon} />
                <span
                  className={"soon" in tile ? "text-ui font-bold" : "text-ui font-bold text-ink"}
                >
                  {tile.label}
                </span>
                {"soon" in tile ? <span className="text-small font-semibold">скоро</span> : null}
              </>
            );

            if ("soon" in tile) {
              return (
                <Card
                  key={tile.id}
                  kind="task"
                  aria-disabled="true"
                  data-menu-tile={tile.id}
                  data-soon=""
                  className={cn(TILE_LOOK, "text-ink2")}
                >
                  {body}
                </Card>
              );
            }

            if (tile.action === "habits") {
              return (
                <Link
                  key={tile.id}
                  to="/habits"
                  data-menu-tile={tile.id}
                  className={cn(TILE_LOOK, "text-ink no-underline")}
                >
                  {body}
                </Link>
              );
            }

            return (
              <button
                key={tile.id}
                type="button"
                data-menu-tile={tile.id}
                className={TILE_LOOK}
                onClick={() => setInboxOpen(true)}
              >
                {body}
              </button>
            );
          })}
        </div>
      </div>

      <InboxSheet
        open={inboxOpen}
        onOpenChange={setInboxOpen}
        onAdd={openInboxAdd}
        onOpenTask={openInboxEdit}
      />
      <TaskSheet
        target={sheet}
        onOpenChange={(o) => !o && setSheet(null)}
        onSaved={(info) => {
          if (info.from === "inbox") setInboxOpen(true);
        }}
      />
    </section>
  );
}

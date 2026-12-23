// Menu screen (#332, #445): grouped module tiles floating directly over the Night Glass sky.
// Settings open from the gear in the header (#536). "Idea or bug" moved here from the bottom bar (#494).
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { FeedbackSheet } from "~/components/feedback/feedback-sheet";
import { Icon, PickIcon } from "~/components/icons/icon";
import type { PickIconName, UiIconName } from "~/components/icons/paths";
import { SettingsSheet } from "~/components/settings/settings-sheet";
import { useHiddenMenu } from "~/components/settings/use-menu-visibility";
import { InboxSheet } from "~/components/today/inbox-sheet";
import { TaskSheet, type TaskSheetTarget } from "~/components/today/task-sheet";
import { Button, Round } from "~/components/ui/button";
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
      action: "habits" | "inbox" | "feedback" | "notes";
    }
  | {
      id: string;
      label: string;
      icon: MenuIcon;
      soon: true;
    };

type MenuGroup = {
  id: string;
  label?: string;
  tiles: readonly MenuTile[];
};

const GROUPS: readonly MenuGroup[] = [
  {
    id: "active",
    tiles: [
      { id: "habits", label: "Habits", icon: { kind: "ui", name: "repeat" }, action: "habits" },
      { id: "inbox", label: "Inbox", icon: { kind: "ui", name: "inbox" }, action: "inbox" },
      {
        id: "feedback",
        label: "Idea or bug",
        icon: { kind: "ui", name: "feedback" },
        action: "feedback",
      },
      { id: "notes", label: "Notes", icon: { kind: "ui", name: "note" }, action: "notes" },
    ],
  },
  {
    id: "mind-time",
    label: "Mind & Time",
    tiles: [
      { id: "ideas", label: "Idea catcher", icon: { kind: "pick", name: "bulb" }, soon: true },
      {
        id: "events",
        label: "Events & Trips",
        icon: { kind: "pick", name: "calendar" },
        soon: true,
      },
    ],
  },
  {
    id: "money-stuff",
    label: "Money & Stuff",
    tiles: [
      { id: "shopping", label: "Shopping", icon: { kind: "pick", name: "cart" }, soon: true },
      {
        id: "subscriptions",
        label: "Subscriptions",
        icon: { kind: "pick", name: "receipt" },
        soon: true,
      },
    ],
  },
  {
    id: "care-calm",
    label: "Care & Calm",
    tiles: [
      { id: "medicine", label: "Medicine", icon: { kind: "pick", name: "pill" }, soon: true },
      { id: "pets", label: "Pets", icon: { kind: "pick", name: "paw" }, soon: true },
      { id: "breathing", label: "Breathing", icon: { kind: "pick", name: "waves" }, soon: true },
    ],
  },
];

const TILE_LOOK =
  "flex min-h-btn-xl flex-col items-center justify-center gap-sp-3 rounded-card border border-edge bg-card px-sp-6 py-sp-7 text-center shadow-lift";

function TileIcon({ icon }: { icon: MenuIcon }) {
  if (icon.kind === "ui") return <Icon name={icon.name} size={28} stroke={1.8} />;
  return <PickIcon name={icon.name} size={28} stroke={1.8} />;
}

export function MenuScreen() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [sheet, setSheet] = useState<TaskSheetTarget>(null);
  const { hidden, showAll } = useHiddenMenu();
  const now = today();

  const visibleGroups = GROUPS.map((group) => ({
    ...group,
    tiles: group.tiles.filter((tile) => !hidden.has(tile.id)),
  })).filter((group) => group.tiles.length > 0);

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
    <section aria-label="Menu">
      <div data-slot="sky">
        <div data-slot="top" data-hero="">
          <h1>Menu</h1>
          <Round aria-label="Settings" onClick={() => setSettingsOpen(true)}>
            <Icon name="settings" size={22} />
          </Round>
        </div>
      </div>

      <div data-slot="menu-sections" className="mt-sp-4 flex flex-col gap-sp-8">
        {visibleGroups.length === 0 ? (
          <Card className="px-sp-9 py-sp-10 text-center text-ink2">
            <p className="m-0 text-body text-ink">All menu items are hidden</p>
            <p className="mt-sp-2 mb-0 text-small text-ink3">
              Your data is safe. Turn items back on in Settings or restore them here.
            </p>
            <Button variant="ghost" className="mt-sp-6" onClick={showAll}>
              Show all
            </Button>
          </Card>
        ) : null}
        {visibleGroups.map((group) => (
          <div key={group.id} data-menu-group={group.id}>
            {group.label ? (
              <h2
                data-slot="menu-group-label"
                className="m-0 mb-sp-4 px-sp-2 text-tiny font-bold tracking-[0.08em] text-ink3 uppercase"
              >
                {group.label}
              </h2>
            ) : null}

            <div data-slot="menu-grid" className="grid grid-cols-2 gap-sp-5">
              {group.tiles.map((tile) => {
                const body = (
                  <>
                    <TileIcon icon={tile.icon} />
                    <span
                      className={
                        "soon" in tile
                          ? "text-ui font-semibold text-ink3"
                          : "text-ui font-bold text-ink"
                      }
                    >
                      {tile.label}
                    </span>
                    {"soon" in tile ? (
                      <span className="text-tiny font-semibold text-ink4">Soon</span>
                    ) : null}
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
                      className={cn(TILE_LOOK, "cursor-default text-ink3")}
                    >
                      {body}
                    </Card>
                  );
                }

                if (tile.action === "habits" || tile.action === "notes") {
                  return (
                    <Link
                      key={tile.id}
                      to={tile.action === "habits" ? "/habits" : "/notes"}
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
                    className={cn(TILE_LOOK, "text-ink")}
                    onClick={() =>
                      tile.action === "feedback" ? setFeedbackOpen(true) : setInboxOpen(true)
                    }
                  >
                    {body}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
      <FeedbackSheet open={feedbackOpen} onOpenChange={setFeedbackOpen} />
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

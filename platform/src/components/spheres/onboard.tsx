// First run: "С чего начнём" — 8 classic life spheres (#onboard in the prototype).
// Opens when no spheres exist and spheresSetup is unset; users can uncheck and rename them.
import { useNavigate } from "@tanstack/react-router";
import { Dialog } from "radix-ui";
import { useEffect, useState } from "react";
import { Glow, Icon } from "~/components/icons/icon";
import { Button } from "~/components/ui/button";
import { SheetFrame } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import type { Row } from "~/data/collections";
import { useCollection, useCloud, useRecords } from "~/data/use-data";
import { newId } from "~/lib/id";
import { CLASSIC_SPHERES, SPHERE_COLORS, liveSpheres } from "~/lib/spheres";
import { cn } from "~/lib/utils";

type ObRow = {
  on: boolean;
  title: string;
  icon: (typeof CLASSIC_SPHERES)[number]["icon"];
  includes: string;
  color: string;
};

function seedRows(): ObRow[] {
  return CLASSIC_SPHERES.map((x, i) => ({
    on: true,
    title: x.title,
    icon: x.icon,
    includes: x.includes,
    color: SPHERE_COLORS[i]!,
  }));
}

export function OnboardSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <SheetFrame open={open} onOpenChange={onOpenChange}>
      {open ? <OnboardBody key="open" onOpenChange={onOpenChange} /> : null}
    </SheetFrame>
  );
}

function OnboardBody({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const { data: spheresData } = useCollection("spheres");
  const { save } = useRecords("spheres");
  const { save: saveSettings } = useRecords("settings");
  const cloud = useCloud(["spheres", "settings"]);
  const [rows, setRows] = useState<ObRow[]>(seedRows);

  const markSetup = () => saveSettings({ id: "main", spheresSetup: true });

  const onSkip = () => {
    onOpenChange(false);
    if (cloud.ok) markSetup();
  };

  const onGo = () => {
    if (!cloud.ok) {
      toast(`Cloud is unavailable (${cloud.reason}) — not saving`);
      return;
    }
    const pick = rows.filter((r) => r.on && r.title.trim());
    onOpenChange(false);
    const base = liveSpheres(spheresData).length;
    pick.forEach((r, i) => {
      save({
        id: newId(),
        title: r.title.trim(),
        includes: r.includes,
        icon: r.icon,
        color: r.color,
        order: base + i + 1,
        vision: "",
        archived: false,
      });
    });
    markSetup();
    toast(pick.length ? `Spheres ready: ${pick.length} 🌿` : "Spheres were not saved");
    void navigate({ to: "/spheres" });
  };

  return (
    <>
      <Dialog.Title asChild>
        <h3 data-grab className="m-0 mb-sp-7 flex-1 text-h2 font-bold tracking-[-0.015em]">
          Where to start
        </h3>
      </Dialog.Title>
      <p className="m-0 mb-sp-2 text-small leading-[1.5] text-ink2">
        Eight spheres of the classic life wheel. Uncheck extras, rename any — tap the name. You can
        add your own later on the Spheres tab.
      </p>
      <div className="mt-sp-4 flex flex-col gap-sp-4">
        {rows.map((r, i) => (
          <div
            key={i}
            {...(!r.on ? { "data-ob-off": "" } : {})}
            className={cn(
              "flex items-center gap-sp-6 rounded-md bg-gray-soft px-sp-5 py-sp-4",
              !r.on && "[&_input]:text-ink3",
            )}
          >
            <button
              type="button"
              role="checkbox"
              aria-checked={r.on}
              aria-label="Include sphere"
              onClick={() =>
                setRows((list) => list.map((row, j) => (j === i ? { ...row, on: !row.on } : row)))
              }
              className={cn(
                "grid size-chk flex-none place-items-center rounded-pill border-2 border-line",
                r.on && "border-sel-strong bg-sel-strong text-sel-ink",
              )}
            >
              {r.on ? <Icon name="check" size={13} stroke={3} /> : null}
            </button>
            <Glow color={r.color} icon={r.icon} size="m" />
            <input
              type="text"
              aria-label="Sphere name"
              maxLength={60}
              value={r.title}
              onChange={(e) => {
                const v = e.target.value;
                setRows((list) => list.map((row, j) => (j === i ? { ...row, title: v } : row)));
              }}
              className="min-w-0 flex-1 rounded-xs border-0 bg-transparent px-sp-2 py-sp-4 text-input text-ink focus:bg-field-focus focus:outline-2 focus:outline-accent"
            />
          </div>
        ))}
      </div>
      <div className="mt-sp-8 flex gap-sp-5">
        <Button variant="ghost" onClick={onSkip}>
          Not yet
        </Button>
        <Button onClick={onGo}>Use these</Button>
      </div>
    </>
  );
}

/** First-run gate: matches boot.js — opens after 600 ms when no spheres exist and setup is unset. */
export function OnboardGate() {
  const spheresQ = useCollection("spheres");
  const settingsQ = useCollection("settings");
  const cloud = useCloud(["spheres", "settings"]);
  const [open, setOpen] = useState(false);

  const spheres = spheresQ.data;
  const settings = (settingsQ.data ?? []).find(
    (s: Row<"settings">) => s.id === "main" && !s.deletedAt,
  );
  const ready = spheresQ.isSuccess && settingsQ.isSuccess;
  const need =
    ready && cloud.ok && liveSpheres(spheres).length === 0 && !(settings?.spheresSetup ?? false);

  useEffect(() => {
    if (!need) return;
    const t = window.setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(t);
  }, [need]);

  return <OnboardSheet open={open} onOpenChange={setOpen} />;
}

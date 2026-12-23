// First run (study 172 B / #615): nothing preselected; tap-to-pick suggested sphere chips,
// inline "Add your own", and "Skip for now". Opens when no spheres exist and spheresSetup is unset.
import { useNavigate } from "@tanstack/react-router";
import { Dialog } from "radix-ui";
import { useEffect, useState } from "react";
import { Glow, Icon } from "~/components/icons/icon";
import type { PickIconName } from "~/components/icons/paths";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/field";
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
  icon: PickIconName;
  includes: string;
  color: string;
};

function seedRows(): ObRow[] {
  return CLASSIC_SPHERES.map((x, i) => ({
    on: false,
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
  const [customTitle, setCustomTitle] = useState("");

  const markSetup = () => saveSettings({ id: "main", spheresSetup: true });

  const onSkip = () => {
    onOpenChange(false);
    if (cloud.ok) markSetup();
  };

  const addCustom = () => {
    const trimmed = customTitle.trim();
    if (!trimmed) return;
    setRows((list) => [
      ...list,
      {
        on: true,
        title: trimmed,
        icon: "star",
        includes: "",
        color: SPHERE_COLORS[list.length % SPHERE_COLORS.length]!,
      },
    ]);
    setCustomTitle("");
  };

  const pickedCount = rows.filter((r) => r.on && r.title.trim()).length;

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
    toast(pick.length ? `Spheres ready: ${pick.length}` : "Spheres were not saved");
    void navigate({ to: "/spheres" });
  };

  return (
    <>
      <Dialog.Title asChild>
        <h3 data-grab className="m-0 mb-sp-6 flex-1 text-h2 font-bold tracking-[-0.015em]">
          Choose your spheres
        </h3>
      </Dialog.Title>
      <p className="m-0 mb-sp-5 text-small leading-[1.5] text-ink2">
        Tap the areas of life you want to see, or add your own. Nothing is preselected.
      </p>
      <div data-slot="chips" className="flex flex-wrap gap-sp-4">
        {rows.map((r, i) => (
          <button
            key={`${r.title}:${i}`}
            type="button"
            data-slot="chip"
            aria-pressed={r.on}
            onClick={() =>
              setRows((list) => list.map((row, j) => (j === i ? { ...row, on: !row.on } : row)))
            }
            className={cn(
              "flex min-h-btn-l items-center gap-sp-3 rounded-pill bg-gray-soft px-sp-5 text-ui font-medium text-ink",
              r.on && "bg-sel text-sel-ink",
            )}
          >
            <Glow color={r.color} icon={r.icon} size="s" />
            <span>{r.title}</span>
            {r.on ? <Icon name="check" size={14} stroke={2.5} /> : null}
          </button>
        ))}
      </div>
      <div className="mt-sp-6 flex items-center gap-sp-4">
        <Input
          type="text"
          aria-label="Add your own sphere"
          placeholder="Add your own…"
          maxLength={60}
          className="mb-0 flex-1"
          value={customTitle}
          onChange={(e) => setCustomTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addCustom();
            }
          }}
        />
        <Button variant="ghost" disabled={!customTitle.trim()} onClick={addCustom}>
          Add
        </Button>
      </div>
      <div className="mt-sp-8 flex gap-sp-5">
        <Button variant="ghost" onClick={onSkip}>
          Skip for now
        </Button>
        <Button disabled={pickedCount === 0} onClick={onGo}>
          {pickedCount ? `Use ${pickedCount}` : "Use selected"}
        </Button>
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

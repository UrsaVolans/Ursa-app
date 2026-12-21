// Settings sheet (P5.13): toggles, experimental variants, data summary, download / upload / clear.
// Scheduled backups belong to P6; summary shows "none yet" when there has been no backup.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  dataSummaryFn,
  exportSnapshotFn,
  importSnapshotFn,
  previewImportFn,
  wipeDataFn,
} from "~/data/snapshot-fns";
import { refreshAll, useCloud, useCollection, useRecords } from "~/data/use-data";
import { fmtTime } from "~/lib/format";
import {
  SKINS,
  SKIN_LABELS,
  type Skin,
  applyCloudShadow,
  applySkin,
  readCloudShadow,
  resolveSkin,
} from "~/lib/skin";
import { SCHEMA, exportFileName, importConfirmText, planTotal } from "~/lib/snapshot";
import { Button } from "~/components/ui/button";
import { confirm } from "~/components/ui/confirm";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { Segmented } from "~/components/ui/segmented";
import { VARIANTS, type VariantName } from "~/lib/variants";
import { AgentsSection } from "./agents-section";
import { useVariant } from "./use-variant";

/** localStorage may throw in private browsing — fall back to defaults. */
function readLocal(key: string): string | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function SettingsSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const qc = useQueryClient();
  const cloud = useCloud(["settings"]);
  const settingsRows = useCollection("settings").data;
  const { save } = useRecords("settings");
  const summary = useQuery({
    queryKey: ["data-summary"],
    queryFn: () => dataSummaryFn(),
    enabled: open,
    staleTime: 15_000,
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const [pickedSkin, setPickedSkin] = useState<Skin | null>(null);
  const [cloudShadow, setCloudShadow] = useState(() => readCloudShadow());
  const [msFill, setMsFill] = useState(() => readLocal("lifeapp.msFill") === "b");
  const [exportedAt, setExportedAt] = useState<string | null>(null);

  const storedSkin = settingsRows?.find((r) => r.id === "main")?.theme;
  const skin: Skin =
    pickedSkin ??
    resolveSkin(
      storedSkin ??
        (typeof document !== "undefined" ? document.documentElement.dataset.skin : undefined),
    );

  function chooseSkin(next: Skin) {
    setPickedSkin(next);
    applySkin(next);
    if (cloud.ok) save({ id: "main", theme: next });
  }

  function toggleCloudShadow() {
    const next = !cloudShadow;
    setCloudShadow(next);
    applyCloudShadow(next);
  }

  const lastExport = exportedAt ?? summary.data?.lastExportAt ?? null;
  const info = !summary.data
    ? "Opening…"
    : [
        `Records: ${summary.data.records}`,
        "Last backup: none yet",
        `Last download everything: ${lastExport ? fmtTime(lastExport) : "none yet"}`,
      ].join(" · ");
  const status = cloud.ok
    ? `Data is stored in the app cloud · schema version ${SCHEMA}`
    : `Cloud is unavailable (${cloud.reason}) — changes are not saved right now · schema version ${SCHEMA}`;

  function toggleMsFill() {
    const next = !msFill;
    setMsFill(next);
    try {
      localStorage.setItem("lifeapp.msFill", next ? "b" : "a");
    } catch {
      /* See above */
    }
  }

  async function download() {
    try {
      const dump = await exportSnapshotFn();
      const name = exportFileName();
      saveFile(name, JSON.stringify(dump, null, 1));
      toast(`File saved: ${name}`);
      const at = new Date();
      setExportedAt(at.toISOString());
      if (cloud.ok) save({ id: "main", lastExportAt: at });
    } catch (e) {
      console.error(e);
      toast("Could not download");
    }
  }

  async function onFile(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    if (!cloud.ok) {
      toast(`Cloud is offline (${cloud.reason}) — nothing saved`);
      return;
    }
    let obj: unknown;
    try {
      obj = JSON.parse(await file.text());
    } catch {
      toast("Not a Ursa App file: could not read");
      return;
    }
    let preview: Awaited<ReturnType<typeof previewImportFn>>;
    try {
      preview = await previewImportFn({ data: { dump: obj } });
    } catch {
      toast("Not a Ursa App file");
      return;
    }
    if (!preview.ok) {
      toast(
        preview.error === "newer"
          ? "File is from a newer version of the app"
          : "Not a Ursa App file",
      );
      return;
    }
    const total = planTotal(preview.plan);
    if (preview.plan.add + preview.plan.upd === 0) {
      toast(
        total ? "Everything in the file is already here — nothing to change" : "No records in file",
      );
      return;
    }
    onOpenChange(false);
    const ok = await confirm({
      title: "Upload from file?",
      text: importConfirmText(preview.plan),
      yes: "Upload",
      no: "Cancel",
    });
    if (!ok) return;
    try {
      const res = await importSnapshotFn({ data: { dump: obj } });
      await refreshAll(qc);
      toast(`Done: uploaded ${res.done} of ${res.total}`);
    } catch (e) {
      console.error(e);
      toast("Could not upload");
    }
  }

  async function wipe() {
    if (!cloud.ok) {
      toast(`Cloud is offline (${cloud.reason}) — nothing saved`);
      return;
    }
    const n = summary.data?.records ?? 0;
    onOpenChange(false);
    const first = await confirm({
      title: "Erase all records?",
      text: `Records to erase: ${n}. Backups and settings will remain — you can restore everything from them or from a downloaded file.`,
      yes: "Continue",
      no: "Cancel",
      danger: true,
    });
    if (!first) return;
    const second = await confirm({
      title: "Erase for sure?",
      text: "This cannot be undone in the app. You can restore only by uploading a file or from a backup.",
      yes: "Yes, erase everything",
      no: "Cancel",
      danger: true,
    });
    if (!second) return;
    try {
      await wipeDataFn();
      await refreshAll(qc);
      toast("Erased. Backups are intact");
    } catch (e) {
      console.error(e);
      toast("Could not erase");
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Settings">
      <div data-slot="theme-picker" className="mb-sp-4">
        <p className="mb-sp-3 text-small text-ink2">Appearance</p>
        <Segmented
          label="Appearance"
          options={SKINS.map((value) => ({ value, label: SKIN_LABELS[value] }))}
          value={skin}
          onChange={chooseSkin}
        />
      </div>
      <Toggle
        checked={cloudShadow}
        onClick={toggleCloudShadow}
        title="Cloud shadow"
        hint="Slow sky shadow drift in Frosted Light"
      />
      <Toggle
        checked={msFill}
        onClick={toggleMsFill}
        title="Milestones: fill left to right"
        hint="Variant B — consecutive by count; off — variant A, by segments with gaps"
      />
      <p className="mt-sp-8 mb-sp-5 text-small text-ink2">Variants — still choosing</p>
      {(Object.keys(VARIANTS) as VariantName[]).map((name) => (
        <VariantRow key={name} name={name} />
      ))}
      <p className="mt-sp-8 mb-sp-5 text-small text-ink2">Data</p>
      <div data-slot="datacard">
        <p data-slot="datainfo">{info}</p>
        <Button onClick={() => void download()}>Download everything</Button>
        <Button variant="ghost" onClick={() => fileRef.current?.click()}>
          Upload from file
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <Button
          variant="danger"
          disabled={cloud.ok && summary.data?.records === 0}
          onClick={() => void wipe()}
        >
          Erase everything
        </Button>
      </div>
      <AgentsSection closeSheet={() => onOpenChange(false)} />
      <p className="mt-sp-8 text-small leading-[1.5] text-ink3">{status}</p>
    </Sheet>
  );
}

function Toggle({
  checked,
  onClick,
  title,
  hint,
}: {
  checked: boolean;
  onClick: () => void;
  title: string;
  hint: string;
}) {
  return (
    <button type="button" data-slot="toggle" role="switch" aria-checked={checked} onClick={onClick}>
      <span>
        {title}
        <small>{hint}</small>
      </span>
      <i data-slot="sw" aria-hidden="true" />
    </button>
  );
}

/** Experimental UI variant from Variant 2, stored per device (src/lib/variants.ts). */
function VariantRow({ name }: { name: VariantName }) {
  const [value, setValue] = useVariant(name);
  const def = VARIANTS[name];
  return (
    <div data-slot="variant" data-variant={name} className="mb-sp-7">
      <p className="text-ui text-ink">{def.title}</p>
      <small className="mb-sp-4 block text-small text-ink3">{def.hint}</small>
      <Segmented
        label={def.title}
        options={def.options.map((o) => ({ value: o.value, label: o.label }))}
        value={value}
        onChange={setValue}
      />
    </div>
  );
}

function saveFile(name: string, text: string) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

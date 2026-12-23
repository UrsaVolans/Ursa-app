// Settings sheet (P5.13, #593): Personalisation (Appearance, Cloud shadow, Task notes),
// Backup & restore with 3-tile Import Preview and typed ERASE sheet (study 177 A), and Agents (176 B).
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
import { SCHEMA, type ImportPlan, exportFileName, planTotal } from "~/lib/snapshot";
import { Icon } from "~/components/icons/icon";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/field";
import { Segmented } from "~/components/ui/segmented";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { MENU_ITEM_CATALOG } from "~/lib/menu-visibility";
import { VARIANTS, type VariantName } from "~/lib/variants";
import { AgentsSection } from "./agents-section";
import { useHiddenMenu } from "./use-menu-visibility";
import { useVariant } from "./use-variant";

type PendingImport = { dump: unknown; plan: Pick<ImportPlan, "add" | "upd" | "same" | "bad"> };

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
  const [exportedAt, setExportedAt] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [importing, setImporting] = useState(false);
  const [eraseOpen, setEraseOpen] = useState(false);
  const [eraseText, setEraseText] = useState("");
  const [erasing, setErasing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuVis = useHiddenMenu();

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
    setPendingImport({ dump: obj, plan: preview.plan });
  }

  async function runImport() {
    if (!pendingImport || importing) return;
    setImporting(true);
    try {
      const res = await importSnapshotFn({ data: { dump: pendingImport.dump } });
      await refreshAll(qc);
      setPendingImport(null);
      onOpenChange(false);
      toast(`Done: uploaded ${res.done} of ${res.total}`);
    } catch (e) {
      console.error(e);
      toast("Could not upload");
    } finally {
      setImporting(false);
    }
  }

  function openErase() {
    if (!cloud.ok) {
      toast(`Cloud is offline (${cloud.reason}) — nothing saved`);
      return;
    }
    setEraseText("");
    setEraseOpen(true);
  }

  async function runErase() {
    if (eraseText.trim() !== "ERASE" || erasing) return;
    setErasing(true);
    try {
      await wipeDataFn();
      await refreshAll(qc);
      setEraseOpen(false);
      setEraseText("");
      onOpenChange(false);
      toast("Erased. Backups are intact");
    } catch (e) {
      console.error(e);
      toast("Could not erase");
    } finally {
      setErasing(false);
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange} title="Settings">
        <p className="mb-sp-4 text-small text-ink2">Personalisation</p>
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
        {(Object.keys(VARIANTS) as VariantName[]).map((name) => (
          <VariantRow key={name} name={name} />
        ))}
        <button
          type="button"
          data-slot="toggle"
          onClick={() => setMenuOpen(true)}
          className="mt-sp-3"
        >
          <span>
            Menu items
            <small>
              {menuVis.hiddenCount === 0
                ? "All items visible"
                : `${menuVis.hiddenCount} hidden · data preserved`}
            </small>
          </span>
          <Icon name="chevronDown" size={16} stroke={2} className="-rotate-90 text-ink3" />
        </button>

        <p className="mt-sp-8 mb-sp-5 text-small text-ink2">Backup & restore</p>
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
        </div>

        <AgentsSection />

        <p className="mt-sp-8 mb-sp-5 text-small text-ink2">Danger zone</p>
        <div data-slot="datacard">
          <p data-slot="datainfo">
            Erase all records in Ursa. Server backups and settings remain intact.
          </p>
          <Button
            variant="danger"
            disabled={cloud.ok && summary.data?.records === 0}
            onClick={openErase}
          >
            Erase everything
          </Button>
        </div>
        <p className="mt-sp-8 text-small leading-[1.5] text-ink3">{status}</p>
      </Sheet>

      <Sheet
        open={pendingImport !== null}
        onOpenChange={(o) => !o && !importing && setPendingImport(null)}
        title="Upload from file?"
      >
        {pendingImport ? (
          <div data-slot="import-preview" className="flex flex-col gap-sp-6">
            <div className="grid grid-cols-3 gap-sp-4 text-center">
              <div className="rounded-card bg-card p-sp-5">
                <b className="block text-h2 font-medium text-ink">+{pendingImport.plan.add}</b>
                <small className="text-small text-ink3">New</small>
              </div>
              <div className="rounded-card bg-card p-sp-5">
                <b className="block text-h2 font-medium text-ink">{pendingImport.plan.upd}</b>
                <small className="text-small text-ink3">Updated</small>
              </div>
              <div className="rounded-card bg-card p-sp-5">
                <b className="block text-h2 font-medium text-ink">{pendingImport.plan.same}</b>
                <small className="text-small text-ink3">Unchanged</small>
              </div>
            </div>
            <p className="m-0 text-small leading-[1.5] text-ink2">
              Nothing already in Ursa will be erased.
              {pendingImport.plan.bad > 0
                ? ` ${pendingImport.plan.bad} invalid entries will be skipped.`
                : ""}
            </p>
            <div className="flex flex-col gap-sp-4">
              <Button disabled={importing} onClick={() => void runImport()}>
                {importing ? "Uploading…" : "Upload"}
              </Button>
              <Button variant="ghost" disabled={importing} onClick={() => setPendingImport(null)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}
      </Sheet>

      <Sheet
        open={eraseOpen}
        onOpenChange={(o) => {
          if (!o && !erasing) {
            setEraseOpen(false);
            setEraseText("");
          }
        }}
        title="Erase all records?"
      >
        <div data-slot="erase-sheet" className="flex flex-col gap-sp-6">
          <p className="m-0 text-small leading-[1.5] text-ink2">
            Records to erase: {summary.data?.records ?? 0}. This cannot be undone in the app — only
            by uploading a file or restoring a backup.
          </p>
          <Button variant="ghost" disabled={erasing} onClick={() => void download()}>
            Download backup first
          </Button>
          <label className="flex flex-col gap-sp-3">
            <span className="text-small text-ink2">Type ERASE to confirm</span>
            <Input
              value={eraseText}
              onChange={(e) => setEraseText(e.target.value)}
              placeholder="ERASE"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
            />
          </label>
          <Button
            variant="danger"
            disabled={eraseText.trim() !== "ERASE" || erasing}
            onClick={() => void runErase()}
          >
            {erasing ? "Erasing…" : "Erase everything"}
          </Button>
        </div>
      </Sheet>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen} title="Menu items">
        <div data-slot="menu-vis-sheet" className="flex flex-col gap-sp-4">
          <p className="m-0 text-small leading-[1.5] text-ink3">
            Choose which items appear in Menu on this device. Hiding an item keeps its data safe.
          </p>
          {menuVis.hiddenCount > 0 ? (
            <Button variant="ghost" onClick={menuVis.showAll}>
              Show all
            </Button>
          ) : null}
          {["Active", "Mind & Time", "Money & Stuff", "Care & Calm"].map((group) => (
            <div key={group} className="mt-sp-3">
              <p className="m-0 mb-sp-2 text-tiny font-semibold tracking-[0.08em] uppercase text-ink3">
                {group}
              </p>
              {MENU_ITEM_CATALOG.filter((item) => item.group === group).map((item) => (
                <Toggle
                  key={item.id}
                  checked={!menuVis.hidden.has(item.id)}
                  onClick={() => menuVis.toggle(item.id)}
                  title={item.label}
                  hint={item.soon ? "Upcoming module" : "Live module"}
                />
              ))}
            </div>
          ))}
        </div>
      </Sheet>
    </>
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

/** Task-note display preference in Personalisation (study 140). */
function VariantRow({ name }: { name: VariantName }) {
  const [value, setValue] = useVariant(name);
  const def = VARIANTS[name];
  return (
    <div data-slot="variant" data-variant={name} className="mt-sp-5 mb-sp-4">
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

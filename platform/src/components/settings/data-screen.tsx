// Data & backups screen (#201, #661): portable JSON export, previewed upload, and typed erase.
// Target: docs/design-reference.md, "Data and backups".
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { SecondaryScroll, SecondarySky } from "~/components/shell/secondary-sky";
import { Button, Round } from "~/components/ui/button";
import { toast } from "~/components/ui/toast";
import {
  dataSummaryFn,
  exportSnapshotFn,
  importSnapshotFn,
  previewImportFn,
  wipeDataFn,
} from "~/data/snapshot-fns";
import { refreshAll, useCloud, useRecords } from "~/data/use-data";
import { fmtNum, fmtRecentTime } from "~/lib/format";
import { exportFileName } from "~/lib/snapshot";
import { EraseSheet, UploadSheet, type UploadState } from "./data-sheets";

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

export function DataScreen() {
  const qc = useQueryClient();
  const cloud = useCloud(["settings"]);
  const { save } = useRecords("settings");
  const summary = useQuery({
    queryKey: ["data-summary"],
    queryFn: () => dataSummaryFn(),
    staleTime: 15_000,
    retry: false,
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const [exportedAt, setExportedAt] = useState<string | null>(null);
  const [uploadState, setUploadState] = useState<UploadState | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadFailed, setUploadFailed] = useState(false);
  const [eraseOpen, setEraseOpen] = useState(false);
  const [eraseText, setEraseText] = useState("");
  const [erasing, setErasing] = useState(false);
  const [eraseFailed, setEraseFailed] = useState(false);

  const online = cloud.ok && !summary.isError;
  const records = summary.data?.records ?? 0;
  const lastExport = exportedAt ?? summary.data?.lastExportAt ?? null;

  async function download() {
    try {
      const dump = await exportSnapshotFn();
      const name = exportFileName();
      saveFile(name, JSON.stringify(dump, null, 1));
      toast(`Saved ${name}`);
      const at = new Date();
      setExportedAt(at.toISOString());
      if (online) save({ id: "main", lastExportAt: at });
    } catch (e) {
      console.error(e);
      toast("Could not download backup");
    }
  }

  async function onFile(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = "";
    if (!file || !online) return;
    setUploadFailed(false);
    let obj: unknown;
    try {
      obj = JSON.parse(await file.text());
    } catch {
      setUploadState({ kind: "wrong", reason: "not-file" });
      return;
    }
    let preview: Awaited<ReturnType<typeof previewImportFn>>;
    try {
      preview = await previewImportFn({ data: { dump: obj } });
    } catch {
      setUploadState({ kind: "wrong", reason: "not-file" });
      return;
    }
    if (!preview.ok) {
      setUploadState({ kind: "wrong", reason: preview.error });
      return;
    }
    if (preview.plan.add + preview.plan.upd === 0) {
      setUploadState({ kind: "unchanged", fileName: file.name });
      return;
    }
    setUploadState({ kind: "changes", fileName: file.name, dump: obj, plan: preview.plan });
  }

  async function runImport() {
    if (uploadState?.kind !== "changes" || uploading) return;
    setUploading(true);
    setUploadFailed(false);
    try {
      const res = await importSnapshotFn({ data: { dump: uploadState.dump } });
      await refreshAll(qc);
      setUploadState(null);
      const noun = res.total === 1 ? "change" : "changes";
      toast(`Uploaded ${res.done} of ${res.total} ${noun}`);
    } catch (e) {
      console.error(e);
      setUploadFailed(true);
    } finally {
      setUploading(false);
    }
  }

  async function runErase() {
    if (eraseText.trim().toUpperCase() !== "ERASE" || erasing) return;
    setErasing(true);
    setEraseFailed(false);
    try {
      await wipeDataFn();
      await refreshAll(qc);
      setEraseOpen(false);
      setEraseText("");
      toast("Erased. Server backups are intact.");
    } catch (e) {
      console.error(e);
      setEraseFailed(true);
    } finally {
      setErasing(false);
    }
  }

  return (
    <section aria-label="Data & backups" data-sec-page="data">
      <SecondarySky />
      <div data-slot="sec-head">
        <Round asChild aria-label="Back">
          <Link to="/menu" search={{ settings: "1" }}>
            <Icon name="back" size={20} stroke={1.9} />
          </Link>
        </Round>
        <h1>Data &amp; backups</h1>
      </div>
      <div data-slot="sec-panel">
        <SecondaryScroll>
          <h2 data-slot="set-heading">Backup &amp; restore</h2>
          <div data-slot="set-box">
            <div data-slot="data-sync">
              <span data-slot="data-sync-state" data-offline={online ? undefined : ""}>
                <i aria-hidden="true" />
                {online ? "Cloud synced" : "Not synced"}
              </span>
              <span>
                {lastExport ? `Last backup: ${fmtRecentTime(lastExport)}` : "No backup yet"}
              </span>
            </div>
            <div data-slot="data-total" data-testid="data-records">
              {summary.data ? fmtNum(records) : "—"}
              <span>{records === 1 ? "record" : "records"}</span>
            </div>
            <p>
              Tasks, habits, projects, spheres, milestones, day notes and ideas in one portable JSON
              file.
            </p>
            <div data-slot="data-actions">
              <Button disabled={!online} onClick={() => void download()}>
                Download backup
              </Button>
              <Button variant="ghost" disabled={!online} onClick={() => fileRef.current?.click()}>
                Upload from file…
              </Button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
          </div>

          <h2 data-slot="set-heading" data-danger="">
            Danger zone
          </h2>
          <div data-slot="set-box" data-danger="">
            <p>
              Clears all records in the app. Server backups and settings stay intact so you can
              still restore.
            </p>
            <div data-slot="data-actions">
              <Button
                variant="danger"
                disabled={!online || !summary.data || records === 0}
                onClick={() => {
                  setEraseText("");
                  setEraseFailed(false);
                  setEraseOpen(true);
                }}
              >
                Erase all records…
              </Button>
            </div>
          </div>
        </SecondaryScroll>
      </div>

      <UploadSheet
        state={uploadState}
        uploading={uploading}
        failed={uploadFailed}
        onClose={() => {
          setUploadState(null);
          setUploadFailed(false);
        }}
        onUpload={() => void runImport()}
        onPickAnother={() => {
          setUploadState(null);
          setUploadFailed(false);
          fileRef.current?.click();
        }}
      />

      <EraseSheet
        open={eraseOpen}
        records={records}
        text={eraseText}
        erasing={erasing}
        failed={eraseFailed}
        onTextChange={setEraseText}
        onDownloadFirst={() => void download()}
        onConfirm={() => void runErase()}
        onClose={() => {
          setEraseOpen(false);
          setEraseText("");
          setEraseFailed(false);
        }}
      />
    </section>
  );
}

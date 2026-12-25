// Upload preview and Erase confirmation sheets for Data & backups (#201, #661).
// Target: docs/design-reference.md, "Data and backups".
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/field";
import { Sheet } from "~/components/ui/sheet";
import { SaveErrorStrip } from "~/components/ui/state";
import { fmtNum } from "~/lib/format";
import { type ImportPlan, planTotal } from "~/lib/snapshot";

export type UploadState =
  | {
      kind: "changes";
      fileName: string;
      dump: unknown;
      plan: Pick<ImportPlan, "add" | "upd" | "same" | "bad">;
    }
  | { kind: "unchanged"; fileName: string }
  | { kind: "wrong"; reason: "not-file" | "newer" };

export function UploadSheet({
  state,
  uploading,
  failed,
  onClose,
  onUpload,
  onPickAnother,
}: {
  state: UploadState | null;
  uploading: boolean;
  failed: boolean;
  onClose: () => void;
  onUpload: () => void;
  onPickAnother: () => void;
}) {
  const changes = state?.kind === "changes" ? state.plan.add + state.plan.upd : 0;
  const total = state?.kind === "changes" ? planTotal(state.plan) : 0;

  return (
    <Sheet
      open={state !== null}
      onOpenChange={(open) => {
        if (!open && !uploading) onClose();
      }}
      title="Upload from file?"
    >
      {state?.kind === "changes" ? (
        <div data-slot="import-preview">
          {failed ? <SaveErrorStrip text="Not uploaded. Tap Upload to try again." /> : null}
          <p data-slot="agent-sub">
            {state.fileName} · {fmtNum(total)} records inspected. Nothing already in Ursa will be
            erased.
          </p>
          <div data-slot="upload-tiles">
            <div data-slot="upload-tile" data-new="">
              <strong>+{fmtNum(state.plan.add)}</strong>
              <small>New</small>
            </div>
            <div data-slot="upload-tile">
              <strong>{fmtNum(state.plan.upd)}</strong>
              <small>Updated</small>
            </div>
            <div data-slot="upload-tile">
              <strong>{fmtNum(state.plan.same)}</strong>
              <small>Unchanged</small>
            </div>
          </div>
          <div data-slot="sheet-stack">
            <Button disabled={uploading} onClick={onUpload}>
              {uploading
                ? "Uploading…"
                : `Upload ${fmtNum(changes)} ${changes === 1 ? "change" : "changes"}`}
            </Button>
            <Button variant="ghost" disabled={uploading} onClick={onClose}>
              Cancel
            </Button>
          </div>
        </div>
      ) : state?.kind === "unchanged" ? (
        <div data-slot="import-preview">
          <p data-slot="agent-sub" className="mb-sp-7">
            Everything in this file is already in Ursa.
          </p>
          <Button variant="ghost" onClick={onClose}>
            Done
          </Button>
        </div>
      ) : state?.kind === "wrong" ? (
        <div data-slot="import-preview">
          <p data-slot="agent-sub" className="mb-sp-7">
            {state.reason === "newer"
              ? "This file is from a newer version of Ursa."
              : "This is not a file from Ursa."}
          </p>
          <Button variant="ghost" onClick={onPickAnother}>
            Choose another file
          </Button>
        </div>
      ) : null}
    </Sheet>
  );
}

export function EraseSheet({
  open,
  records,
  text,
  erasing,
  failed,
  onTextChange,
  onDownloadFirst,
  onConfirm,
  onClose,
}: {
  open: boolean;
  records: number;
  text: string;
  erasing: boolean;
  failed: boolean;
  onTextChange: (value: string) => void;
  onDownloadFirst: () => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const confirmed = text.trim().toUpperCase() === "ERASE";
  const countText = fmtNum(records);
  const noun = records === 1 ? "record" : "records";

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next && !erasing) onClose();
      }}
      title={`Erase ${countText} ${noun}?`}
    >
      <div data-slot="erase-sheet">
        {failed ? <SaveErrorStrip text="Not erased. Try again." /> : null}
        <p data-slot="agent-sub">
          This cannot be undone inside the app. Server backups and settings stay intact.
        </p>
        <label htmlFor="erase-confirm-input" data-slot="erase-label">
          Type <strong>ERASE</strong> to confirm
        </label>
        <Input
          id="erase-confirm-input"
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder="ERASE"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          disabled={erasing}
        />
        <div data-slot="erase-actions">
          <Button variant="ghost" disabled={erasing} onClick={onDownloadFirst}>
            Download backup first
          </Button>
          <Button variant="danger" disabled={!confirmed || erasing} onClick={onConfirm}>
            {erasing ? "Erasing…" : `Erase all ${countText} ${noun}`}
          </Button>
          <Button variant="ghost" disabled={erasing} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

// Shared loading, offline-empty, and failed-save UI states (#661).
// Target: docs/design-reference.md, "Loading, offline and failed save".
import { type CSSProperties, useEffect, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Button } from "~/components/ui/button";
import { SAVE_FAILED_TEXT } from "~/data/use-data";

const SKELETON_DELAY_MS = 300;
const GROUP_ONE = [62, 48] as const;
const GROUP_TWO = [70, 40, 56] as const;

/** Becomes true only when `loading` stays true for at least 300 ms, avoiding skeleton flashes. */
export function useDelayedLoading(loading: boolean): boolean {
  const [prev, setPrev] = useState(loading);
  const [shown, setShown] = useState(false);
  if (prev !== loading) {
    setPrev(loading);
    if (!loading) setShown(false);
  }
  useEffect(() => {
    if (!loading) return;
    const id = window.setTimeout(() => setShown(true), SKELETON_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [loading]);
  return loading && shown;
}

/** Five grey rows in two groups shown after 300 ms while initial data is still arriving. */
export function ListSkeleton({ label = "Loading…" }: { label?: string }) {
  return (
    <div data-slot="list-skeleton" role="status" aria-label={label}>
      <div data-slot="skel-head" />
      {GROUP_ONE.map((w) => (
        <div key={w} data-slot="skel-row" style={{ "--w": `${w}%` } as CSSProperties}>
          <i />
          <div data-slot="skel-lines">
            <span />
            <span />
          </div>
        </div>
      ))}
      <div data-slot="skel-head" data-second="" />
      {GROUP_TWO.map((w) => (
        <div key={w} data-slot="skel-row" style={{ "--w": `${w}%` } as CSSProperties}>
          <i />
          <div data-slot="skel-lines">
            <span />
            <span />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Centered empty-error state when the first request failed and no cached records exist. */
export function LoadErrorState({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div data-slot="load-error" role="alert">
      <Icon name="cloudOff" size={30} stroke={1.6} />
      <p>Could not load {what}</p>
      <small>Check the connection. Your records are safe.</small>
      <Button variant="ghost" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

/** Inline strip under a sheet header when saving fails; keeps the sheet open with its text. */
export function SaveErrorStrip({ text = SAVE_FAILED_TEXT }: { text?: string }) {
  return (
    <div data-slot="save-error" role="alert">
      <Icon name="warn" size={18} stroke={1.8} />
      <span>{text}</span>
    </div>
  );
}

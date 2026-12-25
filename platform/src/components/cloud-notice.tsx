// States of a list whose records are not all there (docs/design-reference.md, "Loading, offline and
// failed save"): grey rows while they load, "Could not load" when there is nothing to show, and the
// notice as the first row when what is shown can no longer be refreshed. No codes on screen.
import type { ReactNode } from "react";
import { Notice } from "~/components/ui/notice";
import { ListSkeleton, LoadErrorState, useDelayedLoading } from "~/components/ui/state";
import type { CollName } from "~/data/collections";
import { useCloud } from "~/data/use-data";

export function CloudNotice({ colls }: { colls: CollName[] }) {
  const cloud = useCloud(colls);
  // With nothing to show the list says so itself (ListGate), never both
  if (cloud.ok || cloud.state !== "offline") return null;
  return (
    <Notice
      role="alert"
      icon="cloudOff"
      title="No connection"
      text="Changes will not be saved"
      action={{ label: "Try again", run: cloud.retry }}
    />
  );
}

/** The list of a screen: `children` only when the records are there. */
export function ListGate({
  colls,
  what,
  children,
}: {
  colls: CollName[];
  /** What is missing: "the day", "projects", … */
  what: string;
  children: ReactNode;
}) {
  const cloud = useCloud(colls);
  const loading = cloud.ok && cloud.state === "loading";
  const skeleton = useDelayedLoading(loading);
  if (cloud.state === "empty-error") return <LoadErrorState what={what} onRetry={cloud.retry} />;
  if (loading) return skeleton ? <ListSkeleton label={`Loading ${what}…`} /> : null;
  return (
    <>
      <CloudNotice colls={colls} />
      {children}
    </>
  );
}

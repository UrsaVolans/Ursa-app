// Notice at the top of a list when the records of the screen could not be loaded.
import { Notice } from "~/components/ui/notice";
import type { CollName } from "~/data/collections";
import { useCloud } from "~/data/use-data";

export function CloudNotice({ colls }: { colls: CollName[] }) {
  const cloud = useCloud(colls);
  if (cloud.ok) return null;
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

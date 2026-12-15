// Notice strip ("Cloud did not respond…"), matching banner() in the prototype.
import { Notice } from "~/components/ui/notice";
import type { CollName } from "~/data/collections";
import { useCloud } from "~/data/use-data";

export function CloudNotice({ colls }: { colls: CollName[] }) {
  const cloud = useCloud(colls);
  if (cloud.ok) return null;
  return (
    <Notice role="alert">
      The cloud did not respond ({cloud.reason}). You can still browse, but changes will not save —
      reload the page a little later.
    </Notice>
  );
}

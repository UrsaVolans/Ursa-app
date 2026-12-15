// Notice strip ("Cloud did not respond…"), matching banner() in the prototype (app/js/boot.js).
import { Notice } from "~/components/ui/notice";
import type { CollName } from "~/data/collections";
import { useCloud } from "~/data/use-data";

export function CloudNotice({ colls }: { colls: CollName[] }) {
  const cloud = useCloud(colls);
  if (cloud.ok) return null;
  return (
    <Notice role="alert">
      Облако не ответило ({cloud.reason}). Смотреть можно, но изменения сейчас не сохраняются —
      перезагрузи страницу чуть позже.
    </Notice>
  );
}

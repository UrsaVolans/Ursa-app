// Плашка «Облако не ответило…» — как banner() в прототипе (app/js/boot.js).
import type { CollName } from "~/data/collections";
import { useCloud } from "~/data/use-data";

export function CloudNotice({ colls }: { colls: CollName[] }) {
  const cloud = useCloud(colls);
  if (cloud.ok) return null;
  return (
    <div className="notice" role="alert">
      Облако не ответило ({cloud.reason}). Смотреть можно, но изменения сейчас не сохраняются —
      перезагрузи страницу чуть позже.
    </div>
  );
}

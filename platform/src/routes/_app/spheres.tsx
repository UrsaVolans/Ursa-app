import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import type { Row } from "~/data/collections";
import { collectionQuery, useCollection, useRecords } from "~/data/use-data";
import { CloudNotice } from "~/components/cloud-notice";

// «Сферы» — заглушка каркаса (П5.1). Пока здесь пример слоя данных (П2.3):
// список сфер читается и переименовывается через него. Настоящий экран — П5.2.
export const Route = createFileRoute("/_app/spheres")({
  staticData: { view: "spheres" },
  // На сервере загружаем сферы заранее; ошибку не бросаем — её покажет плашка.
  loader: ({ context }) => context.queryClient.prefetchQuery(collectionQuery("spheres")),
  component: Spheres,
});

function Spheres() {
  const { data } = useCollection("spheres");
  const spheres = (data ?? [])
    .filter((s) => !s.deletedAt)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return (
    <section aria-label="Сферы">
      <CloudNotice colls={["spheres"]} />
      <div data-slot="top">
        <h1>Сферы</h1>
      </div>
      <h2 className="text-h3">Пример слоя данных</h2>
      {spheres.map((s) => (
        <SphereName key={s.id} sphere={s} />
      ))}
      {/* Временная кнопка на заглушке — проверить выход; в прототипе кнопки нет, только адрес /logout */}
      <form method="post" action="/logout" className="mt-sp-9">
        <button type="submit">Выйти</button>
      </form>
    </section>
  );
}

function SphereName({ sphere }: { sphere: Row<"spheres"> }) {
  const { save } = useRecords("spheres");
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const title = draft?.trim();
    setDraft(null);
    if (title && title !== sphere.title) save({ id: sphere.id, title });
  };
  return (
    <p className="flex items-center gap-sp-4">
      <span style={{ color: sphere.color }}>●</span>
      <input
        aria-label="Название сферы"
        value={draft ?? sphere.title}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="flex-1"
      />
    </p>
  );
}

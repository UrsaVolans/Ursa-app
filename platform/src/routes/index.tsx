import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import type { Row } from "~/data/collections";
import { collectionQuery, useCollection, useRecords } from "~/data/use-data";
import { CloudNotice } from "~/ui/cloud-notice";

// Временная заглушка главной. Список сфер — пример слоя данных (П2.3):
// читается и переименовывается через него. Настоящие экраны — П5.
export const Route = createFileRoute("/")({
  // На сервере загружаем сферы заранее; ошибку не бросаем — её покажет плашка.
  loader: ({ context }) => context.queryClient.prefetchQuery(collectionQuery("spheres")),
  component: Home,
});

function Home() {
  const { data } = useCollection("spheres");
  const spheres = (data ?? [])
    .filter((s) => !s.deletedAt)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return (
    <main style={{ padding: "var(--sp-10) var(--sp-9)", maxWidth: "32rem", margin: "0 auto" }}>
      <CloudNotice colls={["spheres"]} />
      <h1>Урса</h1>
      <p>Новая платформа. Это пустая заглушка.</p>
      <h2 style={{ fontSize: "var(--fs-h3)" }}>Сферы (пример слоя данных)</h2>
      {spheres.map((s) => (
        <SphereName key={s.id} sphere={s} />
      ))}
      {/* Временная кнопка на заглушке — проверить выход; в прототипе кнопки нет, только адрес /logout */}
      <form method="post" action="/logout" style={{ marginTop: "var(--sp-9)" }}>
        <button type="submit">Выйти</button>
      </form>
    </main>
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
    <p style={{ display: "flex", alignItems: "center", gap: "var(--sp-4)" }}>
      <span style={{ color: sphere.color }}>●</span>
      <input
        aria-label="Название сферы"
        value={draft ?? sphere.title}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        style={{ fontSize: "var(--fs-input)", flex: 1 }}
      />
    </p>
  );
}

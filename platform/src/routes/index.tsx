import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getDb } from "~/db/client";

type DbStatus = { ok: true; version: string } | { ok: false; error: string };

// Выполняется только на сервере: спрашивает у Postgres его версию.
const checkDb = createServerFn({ method: "GET" }).handler(async (): Promise<DbStatus> => {
  try {
    const { sql } = getDb();
    const rows = await sql`select version() as version`;
    await sql.end();
    return { ok: true, version: String(rows[0].version) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
});

export const Route = createFileRoute("/")({
  loader: () => checkDb(),
  component: Home,
});

function Home() {
  const status = Route.useLoaderData();
  return (
    <main style={{ padding: "2rem 1.5rem", maxWidth: "32rem", margin: "0 auto" }}>
      <h1>Урса</h1>
      <p>Новая платформа. Это пустая заглушка.</p>
      {status.ok ? (
        <p>✅ База подключена.</p>
      ) : (
        <p>⚠️ База не подключена. Проверь, что DBngin запущен и что есть файл .env.</p>
      )}
      <p style={{ opacity: 0.6, fontSize: "1rem" }}>
        {status.ok ? status.version.split(" on ")[0] : status.error}
      </p>
      {/* Временная кнопка на заглушке — проверить выход; в прототипе кнопки нет, только адрес /logout */}
      <form method="post" action="/logout">
        <button type="submit">Выйти</button>
      </form>
    </main>
  );
}

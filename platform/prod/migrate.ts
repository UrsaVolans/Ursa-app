// Миграции базы перед запуском сервера: bun prod/migrate.ts.
// Та же служебная таблица, что у drizzle-kit (схема ursa, см. drizzle.config.ts), поэтому оба способа совместимы.
// Адрес — DATABASE_URL. Логину нужно право создавать схемы в своей базе: первая миграция
// выполняет create schema if not exists (Postgres проверяет это право, даже если схема уже есть).
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { join } from "node:path";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL не задан");

const sql = postgres(url, { max: 1, connect_timeout: 10, onnotice: () => {} });
try {
  await migrate(drizzle(sql), {
    migrationsFolder: join(import.meta.dir, "..", "drizzle"),
    migrationsSchema: "ursa",
    migrationsTable: "__drizzle_migrations",
  });
  console.log("Миграции применены");
} finally {
  await sql.end();
}

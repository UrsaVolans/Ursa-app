// Database migrations run before server start: bun prod/migrate.ts.
// Uses the same tracking table as drizzle-kit (schema ursa, see drizzle.config.ts) for compatibility.
// Connects via DATABASE_URL. The role needs CREATE SCHEMA permission on its database because
// the first migration executes CREATE SCHEMA IF NOT EXISTS (checked even when schema exists).
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { join } from "node:path";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const sql = postgres(url, { max: 1, connect_timeout: 10, onnotice: () => {} });
try {
  await migrate(drizzle(sql), {
    migrationsFolder: join(import.meta.dir, "..", "drizzle"),
    migrationsSchema: "ursa",
    migrationsTable: "__drizzle_migrations",
  });
  console.log("Migrations applied");
} finally {
  await sql.end();
}

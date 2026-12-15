import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Read database URL from environment only (.env), never hardcoded.
function connect(max: number) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL не задан: скопируй .env.example в .env");
  const sql = postgres(url, { max, connect_timeout: 5 });
  return { db: drizzle(sql, { schema, casing: "snake_case" }), sql };
}

// Standalone single-connection client for CLI scripts (seed, etc.); caller closes via sql.end().
export function getDb() {
  return connect(1);
}

// Shared connection pool for the app server: one per process, stays open.
// Stored on globalThis so dev HMR reloads do not leak connections.
type Conn = ReturnType<typeof connect>;
const holder = globalThis as typeof globalThis & { __ursaDb?: Conn };

export function appDb() {
  holder.__ursaDb ??= connect(5);
  return holder.__ursaDb.db;
}

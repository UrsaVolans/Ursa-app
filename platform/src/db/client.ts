import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

// Адрес базы берём только из окружения (.env), в коде его нет.
export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL не задан: скопируй .env.example в .env");
  const sql = postgres(url, { max: 1, connect_timeout: 5 });
  return { db: drizzle(sql), sql };
}

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Адрес базы берём только из окружения (.env), в коде его нет.
function connect(max: number) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL не задан: скопируй .env.example в .env");
  const sql = postgres(url, { max, connect_timeout: 5 });
  return { db: drizzle(sql, { schema, casing: "snake_case" }), sql };
}

// Своё подключение для скриптов (seed и т. п.): закрыть самому через sql.end().
export function getDb() {
  return connect(1);
}

// Общее подключение для сервера приложения: одно на процесс, не закрываем.
// Лежит в globalThis, чтобы горячая перезагрузка в dev не плодила подключения.
type Conn = ReturnType<typeof connect>;
const holder = globalThis as typeof globalThis & { __ursaDb?: Conn };

export function appDb() {
  holder.__ursaDb ??= connect(5);
  return holder.__ursaDb.db;
}

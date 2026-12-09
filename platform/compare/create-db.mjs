// Создаёт пустую базу ursa_shots на локальном Postgres, если её ещё нет. Ничего не удаляет и рабочую базу не трогает.
// Запуск из platform/: bun compare/create-db.mjs — адрес Postgres берётся из .env (DATABASE_URL).
import postgres from "postgres";

const base = process.env.DATABASE_URL;
if (!base) throw new Error("DATABASE_URL не задан: скопируй .env в platform/");
const admin = postgres(base, { max: 1, onnotice() {} });
const [found] = await admin`select 1 from pg_database where datname = 'ursa_shots'`;
if (found) console.log("ursa_shots уже есть — ничего не делаю");
else {
  await admin.unsafe("create database ursa_shots");
  console.log("создана пустая база ursa_shots");
}
await admin.end();
const url = new URL(base);
url.pathname = "/ursa_shots";
console.log("DATABASE_URL для тестового сервера:", url.toString());

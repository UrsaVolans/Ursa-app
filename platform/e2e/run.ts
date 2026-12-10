// Сквозные тесты одной командой: bun run test:e2e
// 1. Отдельная тестовая база ursa_e2e на том же Postgres (рабочая база не трогается):
//    создаётся, если её нет, схема ursa пересоздаётся с нуля, затем миграции и выдуманные данные.
// 2. Приложение на http://127.0.0.1:3100 с этой базой и выдуманным паролем.
// 3. bun test e2e — проверки через fetch и экранные в WebKit (Playwright), ширина 390 px.
// Уже запущенное приложение: E2E_URL=http://127.0.0.1:3000 bun run test:e2e — тогда база и сервер не трогаются.
import postgres from "postgres";

const TEST_DB = "ursa_e2e";
const PORT = 3100;
const PASSWORD = "ursa-e2e-password";
// Выдуманный секрет для подключения агентов, только для тестов.
const AUTH_SECRET = "ursa-e2e-auth-secret-not-a-real-one-0000";

async function main() {
  if (process.env.E2E_URL) return runTests(process.env.E2E_URL, process.env);

  const base = process.env.DATABASE_URL;
  if (!base) throw new Error("DATABASE_URL не задан: скопируй .env.example в .env");
  const url = new URL(base);
  url.pathname = "/" + TEST_DB;
  const testUrl = url.toString();

  // База создаётся один раз; пересоздаём только схему ursa и только в тестовой базе.
  const admin = postgres(base, { max: 1, onnotice: () => {} });
  const [found] = await admin`select 1 from pg_database where datname = ${TEST_DB}`;
  if (!found) await admin.unsafe(`create database ${TEST_DB}`);
  await admin.end();
  const test = postgres(testUrl, { max: 1, onnotice: () => {} });
  await test.unsafe("drop schema if exists ursa cascade");
  await test.end();

  const env = {
    ...process.env,
    DATABASE_URL: testUrl,
    URSA_PASSWORD: PASSWORD,
    URSA_AUTH_SECRET: AUTH_SECRET,
    URSA_URL: `http://127.0.0.1:${PORT}`,
  };
  for (const script of ["db:migrate", "db:seed"]) await run(["bun", "run", script], env);

  const server = Bun.spawn(
    ["bun", "--bun", "vite", "dev", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
    { env, stdout: "ignore", stderr: "inherit" },
  );
  const origin = `http://127.0.0.1:${PORT}`;
  try {
    await waitFor(origin + "/login");
    return await runTests(origin, env);
  } finally {
    server.kill("SIGINT");
    await server.exited;
  }
}

async function runTests(origin: string, env: Record<string, string | undefined>) {
  // WebKit-запуск в beforeAll: дефолтный timeout 5 с маловат на CI, когда браузеров несколько.
  const proc = Bun.spawn(["bun", "test", "e2e", "--timeout", "60000"], {
    env: { ...env, E2E_URL: origin },
    stdout: "inherit",
    stderr: "inherit",
  });
  return proc.exited;
}

async function run(cmd: string[], env: Record<string, string | undefined>) {
  const code = await Bun.spawn(cmd, { env, stdout: "inherit", stderr: "inherit" }).exited;
  if (code !== 0) throw new Error(`${cmd.join(" ")} — код ${code}`);
}

// Ждём, пока сервер ответит (первая сборка vite — несколько секунд)
async function waitFor(href: string, ms = 60_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      if ((await fetch(href)).ok) return;
    } catch {}
    await Bun.sleep(300);
  }
  throw new Error(`Сервер не ответил за ${ms / 1000} с: ${href}`);
}

process.exit(await main());

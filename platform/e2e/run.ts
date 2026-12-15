// End-to-end tests in one command: bun run test:e2e
// 1. Separate test database ursa_e2e on the same Postgres (working database is untouched):
//    created if missing, ursa schema is recreated from scratch, then migrations and fictitious seed data.
// 2. App served on http://127.0.0.1:3100 with this database and a fictitious password.
// 3. bun test e2e — fetch checks and WebKit (Playwright) screen tests at 390 px width.
// Against an already running app: E2E_URL=http://127.0.0.1:3000 bun run test:e2e — database and server are left untouched.
import postgres from "postgres";

const TEST_DB = "ursa_e2e";
const PORT = 3100;
const PASSWORD = "ursa-e2e-password";
// Fictitious secret for agent connection tests only.
const AUTH_SECRET = "ursa-e2e-auth-secret-not-a-real-one-0000";

async function main() {
  if (process.env.E2E_URL) return runTests(process.env.E2E_URL, process.env);

  const base = process.env.DATABASE_URL;
  if (!base) throw new Error("DATABASE_URL is not set: copy .env.example to .env");
  const url = new URL(base);
  url.pathname = "/" + TEST_DB;
  const testUrl = url.toString();

  // Database is created once; recreate only the ursa schema and only inside the test database.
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
  // WebKit launch in beforeAll: default 5 s timeout is tight on CI when multiple browsers run.
  const proc = Bun.spawn(["bun", "test", "e2e", "--timeout", "60000"], {
    env: { ...env, E2E_URL: origin },
    stdout: "inherit",
    stderr: "inherit",
  });
  return proc.exited;
}

async function run(cmd: string[], env: Record<string, string | undefined>) {
  const code = await Bun.spawn(cmd, { env, stdout: "inherit", stderr: "inherit" }).exited;
  if (code !== 0) throw new Error(`${cmd.join(" ")} exited with code ${code}`);
}

// Wait until the server responds (first Vite build takes a few seconds)
async function waitFor(href: string, ms = 60_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      if ((await fetch(href)).ok) return;
    } catch {}
    await Bun.sleep(300);
  }
  throw new Error(`The server did not respond within ${ms / 1000} s: ${href}`);
}

process.exit(await main());

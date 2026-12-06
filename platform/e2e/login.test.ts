// Сквозная проверка входа на запущенном приложении (bun run dev):
//   bun run test:e2e                      — приложение на http://127.0.0.1:3000
//   E2E_URL=http://127.0.0.1:3001 bun run test:e2e
// Пароль берётся из .env (URSA_PASSWORD). Экранные проверки в WebKit — задача П1.1 (#183).
import { describe, expect, test } from "bun:test";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const html = { Accept: "text/html" };

function get(path: string, cookie = "") {
  return fetch(BASE + path, { redirect: "manual", headers: { ...html, cookie } });
}

function post(path: string, body: Record<string, string>, cookie = "", ip = "e2e-1") {
  return fetch(BASE + path, {
    method: "POST",
    redirect: "manual",
    headers: { Origin: BASE, cookie, "X-Forwarded-For": ip },
    body: new URLSearchParams(body),
  });
}

const sessionFrom = (res: Response) => (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";

describe("вход", () => {
  test("без входа — страница входа", async () => {
    const res = await get("/");
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toEndWith("/login");

    const page = await (await get("/login")).text();
    expect(page).toContain("<h1>Ursa App</h1>");
    expect(page).toContain('name="password"');
  });

  test("неверный пароль — сообщение", async () => {
    const res = await post("/login", { password: "не-тот-пароль" }, "", "e2e-wrong");
    expect(res.headers.get("location")).toBe("/login?e=wrong");
    expect(await (await get("/login?e=wrong")).text()).toContain("Пароль не подошёл.");
  });

  test("вход → приложение → выход → снова вход", async () => {
    expect(PASSWORD.length).toBeGreaterThanOrEqual(10);
    const login = await post("/login", { password: PASSWORD });
    expect(login.status).toBe(303);
    expect(login.headers.get("location")).toBe("/");
    const set = login.headers.get("set-cookie") ?? "";
    expect(set).toContain("HttpOnly");
    expect(set).toContain("SameSite=Lax");
    const cookie = sessionFrom(login);

    expect((await get("/", cookie)).status).toBe(200);

    const logout = await post("/logout", {}, cookie);
    expect(logout.status).toBe(303);
    expect(logout.headers.get("set-cookie")).toContain("Max-Age=0");

    // Старый токен больше не пускает, даже если браузер его не стёр.
    const after = await get("/", cookie);
    expect(after.status).toBe(303);
    expect(after.headers.get("location")).toEndWith("/login");
  });

  test("серверные функции без входа — 401, с чужого сайта — 403", async () => {
    const own = await fetch(BASE + "/_serverFn/x", { method: "POST", headers: { Origin: BASE } });
    expect(own.status).toBe(401);
    const evil = await fetch(BASE + "/_serverFn/x", {
      method: "POST",
      headers: { Origin: "https://evil.example" },
    });
    expect(evil.status).toBe(403);
  });

  test("после 5 неудач адрес закрыт на 15 минут", async () => {
    const ip = `e2e-brute-${Date.now()}`;
    for (let i = 0; i < 5; i++) await post("/login", { password: "не-тот-пароль" }, "", ip);
    const res = await post("/login", { password: PASSWORD }, "", ip);
    expect(res.headers.get("location")).toBe("/login?e=many");
    expect(res.headers.get("set-cookie")).toBeNull();
  }, 15_000);
});

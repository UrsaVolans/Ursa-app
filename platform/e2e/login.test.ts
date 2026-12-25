// End-to-end login verification: bun run test:e2e (e2e/run.ts starts the app on the test DB).
// Against a running app: E2E_URL=http://127.0.0.1:3000 bun run test:e2e — password from .env.
import { describe, expect, test } from "bun:test";
import { copy } from "./support/copy";
import { E2E_PASSWORD, E2E_URL } from "./support/session";

const WRONG_PASSWORD = "wrong-password";
const html = { Accept: "text/html" };

function get(path: string, cookie = "") {
  return fetch(E2E_URL + path, { redirect: "manual", headers: { ...html, cookie } });
}

function post(path: string, body: Record<string, string>, cookie = "", ip = "e2e-1") {
  return fetch(E2E_URL + path, {
    method: "POST",
    redirect: "manual",
    headers: { Origin: E2E_URL, cookie, "X-Forwarded-For": ip },
    body: new URLSearchParams(body),
  });
}

const sessionFrom = (res: Response) => (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";

describe("login", () => {
  test("unauthenticated request shows login page in English (#651)", async () => {
    const res = await get("/");
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toEndWith("/login");

    const page = await (await get("/login")).text();
    expect(page).toContain('<html lang="en"');
    expect(page).toContain(">Ursa</h1>");
    expect(page).toContain('name="password"');
  });

  test("unauthenticated request preserves target screen and ignores external redirects", async () => {
    const res = await get("/projects");
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/login?next=%2Fprojects");

    const login = await post("/login?next=%2Fprojects", { password: E2E_PASSWORD }, "", "e2e-next");
    expect(login.status).toBe(303);
    expect(login.headers.get("location")).toBe("/projects");
    const cookie = sessionFrom(login);
    const appHtml = await (await get("/", cookie)).text();
    expect(appHtml).toContain('<html lang="en"');
    await post("/logout", {}, cookie);

    const evil = await post(
      "/login?next=%2F%2Fevil.example%2Fp",
      { password: E2E_PASSWORD },
      "",
      "e2e-evil",
    );
    expect(evil.status).toBe(303);
    expect(evil.headers.get("location")).toBe("/");
    await post("/logout", {}, sessionFrom(evil));
  });

  test("wrong password shows error message", async () => {
    const res = await post("/login", { password: WRONG_PASSWORD }, "", "e2e-wrong");
    expect(res.headers.get("location")).toBe("/login?e=wrong");
    expect(await (await get("/login?e=wrong")).text()).toContain(copy.login.wrongPassword);
  });

  test("login → app → logout → login again", async () => {
    expect(E2E_PASSWORD.length).toBeGreaterThanOrEqual(10);
    const login = await post("/login", { password: E2E_PASSWORD });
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

    // Old token no longer grants access even if the browser did not clear it.
    const after = await get("/", cookie);
    expect(after.status).toBe(303);
    expect(after.headers.get("location")).toEndWith("/login");
  });

  test("server functions without login return 401; cross-site returns 403", async () => {
    const own = await fetch(E2E_URL + "/_serverFn/x", {
      method: "POST",
      headers: { Origin: E2E_URL },
    });
    expect(own.status).toBe(401);
    const evil = await fetch(E2E_URL + "/_serverFn/x", {
      method: "POST",
      headers: { Origin: "https://evil.example" },
    });
    expect(evil.status).toBe(403);
  });

  test("after 5 failures, IP is locked out for 15 minutes", async () => {
    const ip = `e2e-brute-${Date.now()}`;
    for (let i = 0; i < 5; i++) await post("/login", { password: WRONG_PASSWORD }, "", ip);
    const res = await post("/login", { password: E2E_PASSWORD }, "", ip);
    expect(res.headers.get("location")).toBe("/login?e=many");
    expect(res.headers.get("set-cookie")).toBeNull();
  }, 15_000);
});

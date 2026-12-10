// #177: агенты читают Урсу через /mcp. Ключ создаём и отзываем в настройках (WebKit, 390),
// а ходит с ним настоящий клиент из официальной библиотеки MCP.
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const AGENT = `Проверка ${Date.now()}`;

let browser: Browser;
let page: Page;
let key = "";

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  if (page.url().endsWith("/login")) {
    await page.getByPlaceholder("Пароль").fill(PASSWORD);
    await page.getByRole("button", { name: "Войти" }).click();
    await page.waitForURL(BASE + "/");
    await page.waitForLoadState("networkidle");
  }
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const LIST_TOOLS = { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} };

function call(headers: Record<string, string>, body: unknown = LIST_TOOLS) {
  return fetch(BASE + "/mcp", {
    method: "POST",
    redirect: "manual",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

test("без ключа, с чужим ключом и с одной только cookie — не пускает", async () => {
  expect((await call({})).status).toBe(401);
  expect((await call({ "x-api-key": "ursa_" + "a".repeat(43) })).status).toBe(401);
  expect((await call({ Authorization: "Bearer " + PASSWORD })).status).toBe(401);
  const cookie = (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
  expect((await call({ Cookie: cookie })).status).toBe(401);
  expect((await fetch(BASE + "/mcp", { redirect: "manual" })).status).toBe(401);
});

test("входа через OAuth нет: /.well-known/ отвечает «не найдено»", async () => {
  const res = await fetch(BASE + "/.well-known/oauth-protected-resource/mcp", {
    redirect: "manual",
  });
  expect(res.status).toBe(404);
});

test("в настройках создаётся ключ", async () => {
  await page.getByRole("button", { name: "Настройки" }).click();
  await page.getByRole("textbox", { name: "Имя агента" }).fill(AGENT);
  await page.getByRole("button", { name: "Создать ключ" }).click();
  key = (await page.getByTestId("agent-key").innerText()).trim();
  expect(key).toMatch(/^ursa_[A-Za-z0-9_-]{43}$/);
  expect(await page.getByTestId("agent-address").innerText()).toBe(BASE + "/mcp");
  await page.getByRole("button", { name: "Готово" }).click();
  expect(await page.getByTestId("agent-key").count()).toBe(0);
});

test("агент с ключом видит инструменты только для чтения и читает данные", async () => {
  const client = new Client({ name: "e2e", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(BASE + "/mcp"), {
      requestInit: { headers: { "x-api-key": key } },
    }),
  );
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name).sort()).toEqual([
    "get_day",
    "get_inbox",
    "get_project",
    "list_projects",
    "list_spheres",
    "search_tasks",
  ]);
  expect(tools.every((t) => t.annotations?.readOnlyHint === true)).toBe(true);

  const read = async (name: string, args: Record<string, unknown> = {}) => {
    const res = await client.callTool({ name, arguments: args });
    expect(res.isError).toBeFalsy();
    return JSON.parse((res.content as { text: string }[])[0]!.text);
  };
  const spheres = await read("list_spheres");
  expect(spheres.spheres.map((s: { title: string }) => s.title)).toContain("Здоровье");
  const { projects } = await read("list_projects");
  expect(projects.length).toBeGreaterThan(0);
  expect((await read("get_project", { id: projects[0].id })).title).toBe(projects[0].title);
  expect(Array.isArray((await read("get_day")).tasks)).toBe(true);
  expect(Array.isArray((await read("get_inbox")).inbox)).toBe(true);
  expect((await read("search_tasks")).total).toBeGreaterThan(0);

  const bad = await client.callTool({ name: "get_day", arguments: { date: "вчера" } });
  expect(bad.isError).toBe(true);
  await client.close();
}, 45_000);

test("агент по старой версии протокола (2025) тоже подключается", async () => {
  const res = await call(
    { Authorization: `Bearer ${key}` },
    {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "old", version: "1" },
      },
    },
  );
  expect(res.status).toBe(200);
  expect(await res.text()).toContain('"name":"ursa"');
});

test("отозванный ключ перестаёт пускать", async () => {
  await page.getByRole("button", { name: `Отозвать ключ: ${AGENT}` }).click();
  await page.getByRole("button", { name: "Отозвать", exact: true }).click();
  await page.getByText("Ключ отозван").waitFor();
  expect((await call({ "x-api-key": key })).status).toBe(401);
}, 45_000);

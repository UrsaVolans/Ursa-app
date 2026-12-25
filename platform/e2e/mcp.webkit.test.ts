// #177: agent connects to Ursa via OAuth. Walks through the full flow just as an MCP client does:
// discovers login, registers, owner signs in via browser (WebKit, 390) with password and picks mode,
// agent receives a token and uses it with a real client from the official MCP SDK.
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { createHash, randomBytes } from "node:crypto";
import { type Browser, type Page, webkit } from "playwright";
import { copy } from "./support/copy";
import {
  DEFAULT_VIEWPORT,
  E2E_PASSWORD,
  E2E_URL,
  signIn,
  submitLoginForm,
  openSettings,
} from "./support/session";

const RESOURCE = E2E_URL + "/mcp";
const SCOPE = "ursa:read ursa:write offline_access";
const STAMP = Date.now();

const READ_TOOLS = [
  "get_day",
  "get_inbox",
  "get_project",
  "list_projects",
  "list_spheres",
  "search_tasks",
];
const WRITE_TOOLS = [
  "add_task",
  "archive_task",
  "mark_habit",
  "move_task",
  "restore_task",
  "set_task_done",
];

let browser: Browser;
let page: Page;
// Agent waits here for the response after consent.
let callback: ReturnType<typeof Bun.serve>;
const redirectUri = () => `http://127.0.0.1:${callback.port}/callback`;

beforeAll(async () => {
  callback = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("ok") });
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: DEFAULT_VIEWPORT });
}, 60_000);

afterAll(async () => {
  await browser?.close();
  await callback?.stop(true);
});

const LIST_TOOLS = { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} };

function mcpPost(headers: Record<string, string>, body: unknown = LIST_TOOLS) {
  return fetch(RESOURCE, {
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

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

async function register(name: string): Promise<string> {
  const res = await fetch(E2E_URL + "/auth/oauth2/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_name: name,
      redirect_uris: [redirectUri()],
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    }),
  });
  expect(res.status).toBeLessThan(300);
  return ((await res.json()) as { client_id: string }).client_id;
}

function authorizeRequest(clientId: string) {
  const verifier = randomBytes(32).toString("base64url");
  const query = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri(),
    scope: SCOPE,
    state: "state-1",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    resource: RESOURCE,
  });
  return { verifier, url: `${E2E_URL}/auth/oauth2/authorize?${query}` };
}

function tokenRequest(form: Record<string, string>) {
  return fetch(E2E_URL + "/auth/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form),
  });
}

type Tokens = { access_token: string; refresh_token: string; scope: string };

const refresh = (clientId: string, tokens: Tokens) =>
  tokenRequest({
    grant_type: "refresh_token",
    refresh_token: tokens.refresh_token,
    client_id: clientId,
    resource: RESOURCE,
  });

/** Clicked a button on the consent page — what the agent received. */
async function answerConsent(button: string): Promise<URL> {
  await page.getByRole("button", { name: button }).click();
  await page.waitForURL((url) => url.pathname === "/callback");
  return new URL(page.url());
}

async function exchange(clientId: string, answer: URL, verifier: string): Promise<Tokens> {
  expect(answer.searchParams.get("state")).toBe("state-1");
  const res = await tokenRequest({
    grant_type: "authorization_code",
    code: answer.searchParams.get("code") ?? "",
    code_verifier: verifier,
    client_id: clientId,
    redirect_uri: redirectUri(),
    resource: RESOURCE,
  });
  expect(res.status).toBe(200);
  return (await res.json()) as Tokens;
}

async function signInIfAsked() {
  await signIn(page);
}

async function mcpClient(token: string) {
  const client = new Client({ name: "e2e", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(RESOURCE), {
      requestInit: { headers: bearer(token) },
    }),
  );
  const call = (name: string, args: Record<string, unknown> = {}) =>
    client.callTool({ name, arguments: args });
  const read = async (name: string, args: Record<string, unknown> = {}) => {
    const res = await call(name, args);
    const text = (res.content as { text: string }[])[0]!.text;
    expect(res.isError ? text : "").toBe("");
    return JSON.parse(text);
  };
  const toolNames = async () => (await client.listTools()).tools.map((t) => t.name).sort();
  return { client, call, read, toolNames };
}

const READER = `Reader ${STAMP}`;
const WRITER = `Writer ${STAMP}`;
let readerId = "";
let reader: Tokens;
let writerId = "";
let writer: Tokens;

test("unauthenticated request is rejected and hints login endpoint to agent", async () => {
  const res = await mcpPost({});
  expect(res.status).toBe(401);
  expect(res.headers.get("www-authenticate")).toContain("resource_metadata=");
  expect((await mcpPost(bearer(E2E_PASSWORD))).status).toBe(401);
  expect((await mcpPost({ "x-api-key": "ursa_" + "a".repeat(43) })).status).toBe(401);

  const resource = await (
    await fetch(E2E_URL + "/.well-known/oauth-protected-resource/mcp")
  ).json();
  expect(resource).toMatchObject({
    resource: RESOURCE,
    authorization_servers: [E2E_URL + "/auth"],
  });
  const server = await (
    await fetch(E2E_URL + "/.well-known/oauth-authorization-server/auth")
  ).json();
  expect(server).toMatchObject({
    authorization_endpoint: E2E_URL + "/auth/oauth2/authorize",
    token_endpoint: E2E_URL + "/auth/oauth2/token",
  });
});

test("only connection endpoints from the library are exposed externally", async () => {
  for (const path of ["/auth/token", "/auth/get-session", "/auth/oauth2/consent"]) {
    expect((await fetch(E2E_URL + path, { redirect: "manual" })).status).toBe(404);
  }
});

test("unauthenticated owner sees password first, then access choice; defaults to read-only", async () => {
  readerId = await register(READER);
  const { url, verifier } = authorizeRequest(readerId);
  await page.goto(url);
  await submitLoginForm(page);

  await page.getByRole("heading", { name: copy.oauth.connectHeading(READER) }).waitFor();
  // Dev server may reload a newly opened page on first visit.
  await page.waitForLoadState("networkidle");
  expect(await page.getByRole("radio", { name: copy.oauth.readOnlyPattern }).isChecked()).toBe(
    true,
  );
  if (process.env.E2E_SHOTS) {
    await page.screenshot({ path: `${process.env.E2E_SHOTS}/consent.png`, fullPage: true });
  }
  reader = await exchange(readerId, await answerConsent(copy.oauth.connect), verifier);
  expect(reader.scope.split(" ")).not.toContain("ursa:write");
}, 45_000);

test("app cookie alone is rejected on /mcp", async () => {
  await signInIfAsked();
  const cookie = (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
  expect((await mcpPost({ Cookie: cookie })).status).toBe(401);
}, 45_000);

test("read-only mode exposes no write tools at all", async () => {
  const agent = await mcpClient(reader.access_token);
  expect(await agent.toolNames()).toEqual(READ_TOOLS);
  expect((await agent.read("search_tasks")).total).toBeGreaterThan(0);
  expect(Array.isArray((await agent.read("get_day")).tasks)).toBe(true);

  const attempt = await agent.call("add_task", { title: "should not appear" }).catch(() => null);
  expect(attempt === null || attempt.isError === true).toBe(true);
  expect((await agent.read("search_tasks", { query: "should not appear" })).total).toBe(0);
  await agent.client.close();
}, 45_000);

test("agent using legacy protocol version (2025) also connects", async () => {
  const res = await mcpPost(bearer(reader.access_token), {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-11-25",
      capabilities: {},
      clientInfo: { name: "old", version: "1" },
    },
  });
  expect(res.status).toBe(200);
  expect(await res.text()).toContain('"name":"ursa"');
});

test("denying consent gives agent nothing", async () => {
  await page.goto(authorizeRequest(await register(`Stranger ${STAMP}`)).url);
  await page.waitForLoadState("networkidle");
  const answer = await answerConsent(copy.common.cancel);
  expect(answer.searchParams.get("error")).toBe("access_denied");
  expect(answer.searchParams.get("code")).toBeNull();
}, 45_000);

test("read and write mode: adds, completes, reschedules, and marks habit", async () => {
  writerId = await register(WRITER);
  const { url, verifier } = authorizeRequest(writerId);
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  await page.getByText(copy.oauth.readWritePattern).first().click();
  expect(await page.getByRole("radio", { name: copy.oauth.readWritePattern }).isChecked()).toBe(
    true,
  );
  writer = await exchange(writerId, await answerConsent(copy.oauth.connect), verifier);

  const agent = await mcpClient(writer.access_token);
  expect(await agent.toolNames()).toEqual([...READ_TOOLS, ...WRITE_TOOLS].sort());

  const today = (await agent.read("get_day")).day;
  const sphere = (await agent.read("list_spheres")).spheres[0];
  const title = `Agent task ${STAMP}`;
  const added = await agent.read("add_task", { title, date: today, sphere_ids: [sphere.id] });
  expect(added).toMatchObject({ title, date: today, status: "open", spheres: [sphere.title] });

  expect((await agent.read("set_task_done", { id: added.id, done: true })).status).toBe("done");
  expect((await agent.read("set_task_done", { id: added.id, done: false })).status).toBe("open");

  // #272: archive hides task for both agent and Today in app; restore brings it back.
  const dayIds = async () => (await agent.read("get_day")).tasks.map((t: { id: string }) => t.id);
  const onToday = async () => {
    await page.goto(E2E_URL + "/");
    await page.waitForLoadState("networkidle");
    return page.getByText(title, { exact: true }).count();
  };
  expect(await onToday()).toBe(1);
  const archived = await agent.read("archive_task", { id: added.id });
  expect(archived).toMatchObject({ id: added.id, title });
  expect(archived.archivedAt).toBeTruthy();
  expect(await dayIds()).not.toContain(added.id);
  expect((await agent.read("search_tasks", { query: title })).total).toBe(0);
  expect(await onToday()).toBe(0);
  const archive = await agent.read("search_tasks", { archived: true, query: title });
  expect(archive.tasks.map((t: { id: string }) => t.id)).toEqual([added.id]);
  expect((await agent.call("archive_task", { id: added.id })).isError).toBe(true);

  const restored = await agent.read("restore_task", { id: added.id });
  expect(restored).toMatchObject({ id: added.id, title, date: today, spheres: [sphere.title] });
  expect(restored.archivedAt).toBeUndefined();
  expect(await dayIds()).toContain(added.id);
  expect(await onToday()).toBe(1);
  expect((await agent.call("restore_task", { id: added.id })).isError).toBe(true);

  const moved = await agent.read("move_task", {
    id: added.id,
    date: "2030-01-15",
    part: "evening",
  });
  expect(moved).toMatchObject({ title, date: "2030-01-15", part: copy.parts.evening });
  expect((await agent.read("move_task", { id: added.id, date: null })).date).toBeUndefined();

  const unknown = await agent.call("move_task", { id: added.id, project_id: "no-such-project" });
  expect(unknown.isError).toBe(true);

  const habit = (await agent.read("get_day")).habits[0];
  expect(habit).toBeDefined();
  // Yes/no takes done, others take a number: try what matches this habit.
  const asYesNo = await agent.call("mark_habit", { habit_id: habit.id, done: true });
  if (asYesNo.isError) await agent.read("mark_habit", { habit_id: habit.id, value: 1 });
  const future = await agent.call("mark_habit", {
    habit_id: habit.id,
    date: "2030-01-15",
    done: true,
  });
  expect(future.isError).toBe(true);
  await agent.client.close();
}, 90_000);

test("token refreshes even after logging out of the app", async () => {
  await page.request.post(E2E_URL + "/logout", { headers: { Origin: E2E_URL } });
  const res = await refresh(readerId, reader);
  expect(res.status).toBe(200);
  reader = (await res.json()) as Tokens;
  expect((await mcpPost(bearer(reader.access_token))).status).not.toBe(401);
});

test("settings list connected agents; disconnected agent loses access immediately", async () => {
  await signInIfAsked();
  await openSettings(page);
  await page.getByRole("button", { name: copy.settings.agentsRow }).click();
  await page.waitForURL(/\/agents$/);
  expect(await page.getByTestId("agent-address").innerText()).toBe(RESOURCE);
  await page.getByText(READER).waitFor();
  await page.getByText(WRITER).waitFor();
  if (process.env.E2E_SHOTS) {
    await page.getByTestId("agent-address").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${process.env.E2E_SHOTS}/connections.png` });
  }

  await page.getByRole("button", { name: copy.settings.agents.agentRow(READER) }).click();
  await page
    .getByRole("button", { name: copy.settings.agents.disconnectAgent, exact: true })
    .click();
  // Two steps: the first tap only asks
  expect((await mcpPost(bearer(reader.access_token))).status).not.toBe(401);
  await page.getByRole("button", { name: copy.settings.agents.disconnectConfirm }).click();
  await page.getByText(copy.settings.agents.disconnectedToast(READER)).waitFor();

  expect((await mcpPost(bearer(reader.access_token))).status).toBe(401);
  expect((await refresh(readerId, reader)).ok).toBe(false);
  // Second agent was unaffected.
  expect((await mcpPost(bearer(writer.access_token))).status).not.toBe(401);
  expect((await refresh(writerId, writer)).ok).toBe(true);
}, 60_000);

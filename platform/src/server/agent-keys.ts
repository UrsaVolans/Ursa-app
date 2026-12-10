// Ключи агентов (#177): с ними агенты входят в /mcp вместо пароля.
// Ключ показываем один раз при создании; в базе — только SHA-256. Отзыв — удаление строки.
import { asc, eq } from "drizzle-orm";
import { appDb } from "~/db/client";
import { agentKeys } from "~/db/schema";
import { newId } from "~/lib/id";
import { hashToken, newToken } from "~/server/auth";

export const KEY_PREFIX = "ursa_";
export const MAX_KEYS = 20;
// Префикс и 32 случайных байта в base64url. Всё остальное отклоняем, не заглядывая в базу.
const KEY_SHAPE = /^ursa_[A-Za-z0-9_-]{43}$/;
// «Когда заходил» обновляем не чаще раза в минуту, чтобы не писать в базу на каждый запрос.
const TOUCH_MS = 60_000;

export type AgentKeyInfo = {
  id: string;
  name: string;
  createdAt: Date;
  lastUsedAt: Date | null;
};

export const newAgentKey = () => KEY_PREFIX + newToken();
export const looksLikeAgentKey = (key: string) => KEY_SHAPE.test(key);

/** Ключ из заголовка запроса: `Authorization: Bearer …` или `x-api-key: …`. */
export function requestAgentKey(request: Request): string {
  const auth = request.headers.get("authorization")?.trim() ?? "";
  if (auth) return auth.replace(/^Bearer\s+/i, "");
  return request.headers.get("x-api-key")?.trim() ?? "";
}

export async function listAgentKeys(): Promise<AgentKeyInfo[]> {
  return appDb()
    .select({
      id: agentKeys.id,
      name: agentKeys.name,
      createdAt: agentKeys.createdAt,
      lastUsedAt: agentKeys.lastUsedAt,
    })
    .from(agentKeys)
    .orderBy(asc(agentKeys.createdAt));
}

export async function createAgentKey(
  name: string,
): Promise<{ ok: true; key: string } | { ok: false; code: "too_many" }> {
  const db = appDb();
  if ((await db.$count(agentKeys)) >= MAX_KEYS) return { ok: false, code: "too_many" };
  const key = newAgentKey();
  await db.insert(agentKeys).values({ id: newId(), name, tokenHash: hashToken(key) });
  return { ok: true, key };
}

export async function revokeAgentKey(id: string): Promise<void> {
  await appDb().delete(agentKeys).where(eq(agentKeys.id, id));
}

/** Чей это ключ. null — ключ чужой или отозван. */
export async function agentByKey(key: string, now = new Date()) {
  if (!looksLikeAgentKey(key)) return null;
  const db = appDb();
  const [row] = await db
    .select({ id: agentKeys.id, name: agentKeys.name, lastUsedAt: agentKeys.lastUsedAt })
    .from(agentKeys)
    .where(eq(agentKeys.tokenHash, hashToken(key)))
    .limit(1);
  if (!row) return null;
  if (!row.lastUsedAt || now.getTime() - row.lastUsedAt.getTime() > TOUCH_MS) {
    await db.update(agentKeys).set({ lastUsedAt: now }).where(eq(agentKeys.id, row.id));
  }
  return { id: row.id, name: row.name };
}

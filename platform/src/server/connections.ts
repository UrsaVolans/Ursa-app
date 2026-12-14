// Connected agents (#177). A connection corresponds to an owner consent row: while present,
// agent tokens remain valid; disconnecting deletes it along with its tokens.
import { and, desc, eq } from "drizzle-orm";
import { appDb } from "~/db/client";
import { oauthAccessTokens, oauthClients, oauthConsents, oauthRefreshTokens } from "~/db/schema";
import { type AccessMode, modeOf } from "~/lib/agent-access";

/** Client name is self-reported by the app, so display its URL alongside when known. */
export function clientLabel(name: string | null | undefined, clientId: string): string {
  let host = "";
  try {
    const url = new URL(clientId);
    if (url.protocol === "https:") host = url.host;
  } catch {}
  const title = name?.trim().slice(0, 60);
  if (title && host) return `${title} (${host})`;
  return title || host || "Агент";
}

export async function clientName(clientId: string): Promise<string> {
  const [row] = await appDb()
    .select({ name: oauthClients.name })
    .from(oauthClients)
    .where(eq(oauthClients.clientId, clientId));
  return clientLabel(row?.name, clientId);
}

const columns = {
  id: oauthConsents.id,
  clientId: oauthConsents.clientId,
  name: oauthClients.name,
  scopes: oauthConsents.scopes,
  createdAt: oauthConsents.createdAt,
  lastUsedAt: oauthConsents.lastUsedAt,
};

export async function findConnection(userId: string, clientId: string) {
  const [row] = await appDb()
    .select(columns)
    .from(oauthConsents)
    .innerJoin(oauthClients, eq(oauthClients.clientId, oauthConsents.clientId))
    .where(and(eq(oauthConsents.userId, userId), eq(oauthConsents.clientId, clientId)));
  return row ? { ...row, name: clientLabel(row.name, row.clientId) } : undefined;
}

/** Update last-seen timestamp at most once per minute. */
export async function recordUse(
  connection: { id: string; lastUsedAt: Date | null },
  now = new Date(),
) {
  if (connection.lastUsedAt && now.getTime() - connection.lastUsedAt.getTime() < 60_000) return;
  await appDb()
    .update(oauthConsents)
    .set({ lastUsedAt: now })
    .where(eq(oauthConsents.id, connection.id));
}

export type Connection = {
  id: string;
  name: string;
  mode: AccessMode | null;
  createdAt: Date;
  lastUsedAt: Date | null;
};

export async function listConnections(): Promise<Connection[]> {
  const rows = await appDb()
    .select(columns)
    .from(oauthConsents)
    .innerJoin(oauthClients, eq(oauthClients.clientId, oauthConsents.clientId))
    .orderBy(desc(oauthConsents.createdAt));
  return rows.map((r) => ({
    id: r.id,
    name: clientLabel(r.name, r.clientId),
    mode: modeOf(r.scopes) ?? null,
    createdAt: r.createdAt,
    lastUsedAt: r.lastUsedAt,
  }));
}

export async function revokeConnection(id: string) {
  await appDb().transaction(async (tx) => {
    const [gone] = await tx.delete(oauthConsents).where(eq(oauthConsents.id, id)).returning();
    if (!gone) return;
    await tx.delete(oauthAccessTokens).where(eq(oauthAccessTokens.clientId, gone.clientId));
    await tx.delete(oauthRefreshTokens).where(eq(oauthRefreshTokens.clientId, gone.clientId));
  });
}

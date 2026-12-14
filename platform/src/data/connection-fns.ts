// Connected agents — for Settings and the OAuth consent page (#177).
// Server functions require an authenticated session (enforced in start.ts).
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { recordId } from "~/data/collections";
import { clientName, listConnections, revokeConnection } from "~/server/connections";
import { oauthConfig } from "~/server/oauth";

const shortErrors = createMiddleware({ type: "function" }).server(async ({ next }) => {
  try {
    return await next();
  } catch (e) {
    if (e instanceof z.ZodError) throw new Error("invalid");
    console.error("connections:", e);
    throw new Error("server_error");
  }
});

/** `address` is null while no agent OAuth secret is configured on the server. */
export const listConnectionsFn = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .handler(async () => ({
    address: oauthConfig()?.resource ?? null,
    connections: await listConnections(),
  }));

export const revokeConnectionFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(z.object({ id: recordId }).strict())
  .handler(({ data }) => revokeConnection(data.id));

export const consentClientFn = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .validator(z.object({ clientId: z.string().max(2048) }).strict())
  .handler(({ data }) => clientName(data.clientId));

// Ключи агентов для настроек (#177). Серверные функции доступны только вошедшему (start.ts).
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { recordId } from "~/data/collections";
import { createAgentKey, listAgentKeys, revokeAgentKey } from "~/server/agent-keys";

const shortErrors = createMiddleware({ type: "function" }).server(async ({ next }) => {
  try {
    return await next();
  } catch (e) {
    if (e instanceof z.ZodError) throw new Error("invalid");
    console.error("agent-keys:", e);
    throw new Error("server_error");
  }
});

export const listAgentKeysFn = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .handler(() => listAgentKeys());

export const createAgentKeyFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(z.object({ name: z.string().trim().min(1).max(40) }).strict())
  .handler(({ data }) => createAgentKey(data.name));

export const revokeAgentKeyFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(z.object({ id: recordId }).strict())
  .handler(({ data }) => revokeAgentKey(data.id));

// Settings server functions: data summary, "Скачать всё" (Download everything) snapshot, upload, wipe.
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { appDb } from "~/db/client";
import { importDump, loadSnapshot, previewDump, summarize, wipeAll } from "~/server/snapshot";

const shortErrors = createMiddleware({ type: "function" }).server(async ({ next }) => {
  try {
    return await next();
  } catch (e) {
    if (e instanceof z.ZodError) throw new Error("invalid");
    if (e instanceof Error && (e.message === "not-file" || e.message === "newer")) throw e;
    console.error("Снимок данных:", e);
    throw new Error("server_error");
  }
});

export const dataSummaryFn = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .handler(() => summarize(appDb()));

export const exportSnapshotFn = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .handler(() => loadSnapshot(appDb()));

const dumpInput = z.object({ dump: z.unknown() }).strict();

export const previewImportFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(dumpInput)
  .handler(({ data }) => previewDump(data.dump));

export const importSnapshotFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(dumpInput)
  .handler(({ data }) => importDump(data.dump));

export const wipeDataFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .handler(() => wipeAll());

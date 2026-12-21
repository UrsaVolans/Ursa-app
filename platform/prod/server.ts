// Production server for Docker: serves dist/client directly and delegates everything else to dist/server.
// Run: bun prod/server.ts (after bun run build). Listens on PORT, default 3000.
import { join, normalize, sep } from "node:path";
import { startBackups } from "./backup";

const root = join(import.meta.dir, "..");
const clientDir = join(root, "dist", "client");

type App = { fetch(request: Request): Response | Promise<Response> };

// Build path dynamically so typecheck does not look for dist/ prior to build.
const { default: app } = (await import(join(root, "dist", "server", "server.js"))) as {
  default: App;
};

const YEAR = 365 * 24 * 60 * 60;

// File from dist/client, or null if absent or outside root directory.
async function staticFile(pathname: string): Promise<Response | null> {
  let rel: string;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const path = normalize(join(clientDir, rel));
  if (!path.startsWith(clientDir + sep)) return null;
  const file = Bun.file(path);
  const stat = await file.stat().catch(() => null);
  if (!stat?.isFile()) return null;
  return new Response(file, {
    headers: {
      // Filenames under /assets/ are content-hashed and can be cached indefinitely.
      "Cache-Control": rel.startsWith("/assets/")
        ? `public, max-age=${YEAR}, immutable`
        : "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

const port = Number(process.env.PORT ?? 3000);

Bun.serve({
  port,
  async fetch(request) {
    if (request.method === "GET" || request.method === "HEAD") {
      const file = await staticFile(new URL(request.url).pathname);
      if (file) return file;
    }
    return app.fetch(request);
  },
});

console.log(`Ursa listening on port ${port}`);

// Encrypted off-server database backups (#266); off unless S3_* and BACKUP_PASSPHRASE are set.
startBackups();

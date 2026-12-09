// Боевой сервер для Docker: файлы из dist/client отдаёт сам, всё остальное — приложению из dist/server.
// Запуск: bun prod/server.ts (после bun run build). Порт — переменная PORT, по умолчанию 3000.
import { join, normalize, sep } from "node:path";

const root = join(import.meta.dir, "..");
const clientDir = join(root, "dist", "client");

type App = { fetch(request: Request): Response | Promise<Response> };

// Путь собирается из строки, чтобы typecheck не искал dist до сборки.
const { default: app } = (await import(join(root, "dist", "server", "server.js"))) as {
  default: App;
};

const YEAR = 365 * 24 * 60 * 60;

// Файл из dist/client или null, если такого нет (или путь ведёт за пределы папки).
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
      // Имена файлов в /assets/ содержат хеш содержимого — их можно хранить вечно.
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

console.log(`Урса слушает порт ${port}`);

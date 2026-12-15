// Brute-force login protection — matches prototype temporary guard:
// 5 failed attempts from one IP lock out logins from that IP for 15 minutes.
// Each subsequent failure extends the window by another 15 minutes. Stored in memory.

export const MAX_FAILS = 5;
export const BLOCK_MS = 15 * 60_000;
const MAX_TRACKED = 1000;

type Entry = { n: number; until: number };

export class LoginGuard {
  private fails = new Map<string, Entry>();

  blocked(ip: string, now = Date.now()): boolean {
    const f = this.fails.get(ip);
    return !!f && f.n >= MAX_FAILS && f.until > now;
  }

  fail(ip: string, now = Date.now()): void {
    const f = this.fails.get(ip);
    const n = (f && f.until > now ? f.n : 0) + 1;
    this.fails.set(ip, { n, until: now + BLOCK_MS });
    if (this.fails.size > MAX_TRACKED) this.prune(now);
  }

  success(ip: string): void {
    this.fails.delete(ip);
  }

  private prune(now: number): void {
    for (const [ip, f] of this.fails) if (f.until <= now) this.fails.delete(ip);
  }
}

// Single guard per process; stored on globalThis so dev HMR does not reset it.
const holder = globalThis as typeof globalThis & { __ursaLoginGuard?: LoginGuard };
export function loginGuard(): LoginGuard {
  holder.__ursaLoginGuard ??= new LoginGuard();
  return holder.__ursaLoginGuard;
}

// Client IP: behind Dokploy proxy (Traefik), the last entry in X-Forwarded-For is appended
// by the proxy and cannot be spoofed, whereas earlier entries are client-controlled.
export function clientIp(request: Request): string {
  const xf = request.headers.get("x-forwarded-for");
  const last = xf?.split(",").at(-1)?.trim();
  return last || request.headers.get("x-real-ip") || "local";
}

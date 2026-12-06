// Защита от перебора пароля — как в прототипе (временное решение там же):
// 5 неудачных попыток с одного адреса → 15 минут вход с него закрыт.
// Каждая неудача отодвигает окно ещё на 15 минут. Хранится в памяти процесса.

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

// Один сторож на процесс; в globalThis — чтобы горячая перезагрузка в dev его не сбрасывала.
const holder = globalThis as typeof globalThis & { __ursaLoginGuard?: LoginGuard };
export function loginGuard(): LoginGuard {
  holder.__ursaLoginGuard ??= new LoginGuard();
  return holder.__ursaLoginGuard;
}

// Адрес клиента. За прокси Dokploy (Traefik) последний адрес в X-Forwarded-For
// дописывает сам прокси — его не подделать. Первый адрес клиент может написать любой.
export function clientIp(request: Request): string {
  const xf = request.headers.get("x-forwarded-for");
  const last = xf?.split(",").at(-1)?.trim();
  return last || request.headers.get("x-real-ip") || "local";
}

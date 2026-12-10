// Не больше N запросов за промежуток (по умолчанию — за минуту) от одного агента (#177):
// чтобы зациклившийся бот не завалил сервер. Хранится в памяти процесса.
export const PER_MINUTE = 120;
const WINDOW_MS = 60_000;

export class RateLimit {
  private windows = new Map<string, { n: number; since: number }>();
  constructor(
    private max = PER_MINUTE,
    private windowMs = WINDOW_MS,
  ) {}

  allow(id: string, now = Date.now()): boolean {
    const w = this.windows.get(id);
    if (!w || now - w.since >= this.windowMs) {
      this.windows.set(id, { n: 1, since: now });
      return true;
    }
    w.n++;
    return w.n <= this.max;
  }
}

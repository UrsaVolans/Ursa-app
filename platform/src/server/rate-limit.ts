// Не больше N запросов в минуту на одного агента (#177): чтобы зациклившийся бот
// не завалил сервер. Хранится в памяти процесса.
export const PER_MINUTE = 120;
const WINDOW_MS = 60_000;

export class RateLimit {
  private windows = new Map<string, { n: number; since: number }>();
  constructor(private max = PER_MINUTE) {}

  allow(id: string, now = Date.now()): boolean {
    const w = this.windows.get(id);
    if (!w || now - w.since >= WINDOW_MS) {
      this.windows.set(id, { n: 1, since: now });
      return true;
    }
    w.n++;
    return w.n <= this.max;
  }
}

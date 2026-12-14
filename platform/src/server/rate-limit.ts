// At most N requests per interval (default: per minute) from a single agent (#177):
// prevents a looping bot from overwhelming the server. Stored in process memory.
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

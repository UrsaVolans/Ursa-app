// Local encrypted backup mirror (#531): copies `backups/ursa-*.enc` objects from a read-only
// S3/R2 bucket to a local folder verbatim (still encrypted; no passphrase required), then applies
// longer local retention (last N daily copies plus one per calendar month).
import { mkdir, readdir, rename, stat, unlink } from "node:fs/promises";
import { join } from "node:path";
import {
  backupKey,
  backupTime,
  isEncryptedBackup,
  listBackups,
  type ReadOnlyObjectStore,
} from "./backup";

export type LocalRetention = {
  /** Number of newest copies to always keep (default: 30). */
  keepDaily?: number;
  /** Number of calendar months to keep one copy for; null/undefined keeps one per month indefinitely. */
  keepMonthly?: number | null;
};

/**
 * Splits valid `ursa-YYYYMMDD-HHMMSS` backup names into `keep` and `prune` sets (both oldest first).
 * Keeps the newest `keepDaily` copies plus the latest copy of each calendar month (optionally capped
 * to the newest `keepMonthly` months). Unrecognized names are ignored and never pruned.
 */
export function planLocalRetention(
  names: string[],
  opts: LocalRetention = {},
): { keep: string[]; prune: string[] } {
  const valid = [...new Set(names.filter((n) => backupTime(n) !== null))].sort();
  if (valid.length === 0) return { keep: [], prune: [] };

  const keepDaily = Math.max(1, Math.floor(opts.keepDaily ?? 30));
  const keepSet = new Set(valid.slice(-keepDaily));

  const latestByMonth = new Map<string, string>();
  for (const name of valid) {
    const month = name.slice(5, 11); // YYYYMM from ursa-YYYYMMDD-HHMMSS
    latestByMonth.set(month, name);
  }
  const monthlyAnchors = [...latestByMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, name]) => name);

  const monthlyCap = opts.keepMonthly;
  if (monthlyCap == null || !Number.isFinite(monthlyCap)) {
    for (const name of monthlyAnchors) keepSet.add(name);
  } else {
    const cap = Math.max(0, Math.floor(monthlyCap));
    if (cap > 0) {
      for (const name of monthlyAnchors.slice(-cap)) keepSet.add(name);
    }
  }

  const keep = valid.filter((n) => keepSet.has(n));
  const prune = valid.filter((n) => !keepSet.has(n));
  return { keep, prune };
}

/** Parses simple KEY=VALUE lines from an env file (outside git), supporting quotes and comments. */
export function parseEnvFile(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const body = line.startsWith("export ") ? line.slice("export ".length).trim() : line;
    const eq = body.indexOf("=");
    if (eq <= 0) continue;
    const key = body.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = body.slice(eq + 1).trim();
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
      value = value.slice(1, -1).replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
    } else if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

/** Loads a local env file without overwriting non-empty variables already set in `baseEnv`. */
export async function loadEnvFile(
  filePath: string,
  baseEnv: Record<string, string | undefined> = process.env,
): Promise<Record<string, string | undefined>> {
  const parsed = parseEnvFile(await Bun.file(filePath).text());
  const merged: Record<string, string | undefined> = { ...parsed };
  for (const [k, v] of Object.entries(baseEnv)) {
    if (v !== undefined && v !== "") merged[k] = v;
  }
  return merged;
}

export type MirrorResult = {
  downloaded: string[];
  skipped: string[];
  pruned: string[];
  kept: string[];
  latest: string | null;
  latestAgeHours: number | null;
  stale: boolean;
  bytesDownloaded: number;
};

/**
 * Mirrors encrypted `.enc` backups from a read-only bucket into `dir` using atomic writes.
 * Never mutates the bucket, never needs `BACKUP_PASSPHRASE`, and only prunes local files after
 * all downloads succeed. Non-backup files in `dir` are never touched.
 */
export async function syncBackupsToDir(opts: {
  store: ReadOnlyObjectStore;
  dir: string;
  keepDaily?: number;
  keepMonthly?: number | null;
  /** Flag `stale: true` if the newest backup is older than this many hours (default: 48; 0 disables). */
  maxAgeHours?: number;
  now?: Date;
}): Promise<MirrorResult> {
  await mkdir(opts.dir, { recursive: true });

  const remote = (await listBackups(opts.store)).filter((n) => backupTime(n) !== null);
  const existing = new Set<string>();
  for (const entry of await readdir(opts.dir)) {
    if (!entry.endsWith(".enc")) continue;
    const stem = entry.slice(0, -".enc".length);
    if (!backupTime(stem)) continue;
    const info = await stat(join(opts.dir, entry));
    if (info.isFile() && info.size > 0) existing.add(stem);
  }

  const downloaded: string[] = [];
  const skipped: string[] = [];
  let bytesDownloaded = 0;

  for (const name of remote) {
    if (existing.has(name)) {
      skipped.push(name);
      continue;
    }
    const bytes = await opts.store.get(backupKey(name));
    if (!isEncryptedBackup(bytes)) {
      throw new Error(`refusing invalid backup object: ${name}`);
    }
    const target = join(opts.dir, `${name}.enc`);
    const tmp = join(opts.dir, `.${name}.enc.tmp.${process.pid}`);
    try {
      await Bun.write(tmp, bytes);
      await rename(tmp, target);
    } catch (err) {
      await unlink(tmp).catch(() => {});
      throw err;
    }
    existing.add(name);
    downloaded.push(name);
    bytesDownloaded += bytes.length;
  }

  const { keep, prune } = planLocalRetention([...existing], {
    keepDaily: opts.keepDaily,
    keepMonthly: opts.keepMonthly,
  });
  for (const name of prune) {
    await unlink(join(opts.dir, `${name}.enc`));
  }

  const latest = keep.at(-1) ?? null;
  const now = opts.now ?? new Date();
  const latestAt = latest ? backupTime(latest) : null;
  const latestAgeHours = latestAt
    ? Math.max(0, (now.getTime() - latestAt.getTime()) / 3600e3)
    : null;
  const maxAgeHours = opts.maxAgeHours ?? 48;
  const stale = maxAgeHours > 0 && (latestAgeHours === null || latestAgeHours > maxAgeHours);

  return {
    downloaded,
    skipped,
    pruned: prune,
    kept: keep,
    latest,
    latestAgeHours,
    stale,
    bytesDownloaded,
  };
}

/** Sends a macOS Notification Center alert via osascript (arguments passed safely via argv). */
export function notifyMacOS(title: string, message: string, platform = process.platform): boolean {
  if (platform !== "darwin") return false;
  try {
    const res = Bun.spawnSync([
      "osascript",
      "-e",
      "on run argv\ndisplay notification (item 1 of argv) with title (item 2 of argv)\nend run",
      "--",
      message,
      title,
    ]);
    return res.exitCode === 0;
  } catch {
    return false;
  }
}

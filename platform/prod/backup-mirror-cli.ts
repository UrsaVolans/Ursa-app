// Scheduled macOS local backup mirror CLI (#531).
// Copies encrypted `backups/ursa-*.enc` objects from a read-only R2 token to BACKUP_MIRROR_DIR.
// Never requires BACKUP_PASSPHRASE. Logs every run and notifies on macOS if a run fails or backups go stale.
//
// Usage:
//   bun prod/backup-mirror-cli.ts [--env /path/to/backup-mirror.env]
//
// Required env: S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, BACKUP_MIRROR_DIR
// Optional env: BACKUP_MIRROR_KEEP_DAILY (30), BACKUP_MIRROR_KEEP_MONTHLY (unlimited),
//               BACKUP_MIRROR_MAX_AGE_HOURS (48; 0 disables), BACKUP_MIRROR_LOG, BACKUP_MIRROR_NOTIFY (1)
import { appendFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { s3Store, sanitizeBackupError } from "./backup";
import { loadEnvFile, notifyMacOS, syncBackupsToDir } from "./backup-mirror";

function parseArgs(argv: string[]) {
  let envPath = process.env.BACKUP_MIRROR_ENV || "";
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--env" && argv[i + 1]) {
      envPath = argv[++i]!;
    } else if (argv[i] === "--help" || argv[i] === "-h") {
      console.log("usage: bun prod/backup-mirror-cli.ts [--env <path>]");
      process.exit(0);
    }
  }
  return { envPath };
}

function optionalNumber(raw: string | undefined): number | undefined {
  if (raw === undefined || raw.trim() === "") return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`invalid numeric setting: ${raw}`);
  return n;
}

async function recordLog(logPath: string | undefined, line: string, isError: boolean) {
  if (isError) console.error(line);
  else console.log(line);
  if (!logPath) return;
  try {
    await mkdir(dirname(logPath), { recursive: true });
    await appendFile(logPath, `${line}\n`, "utf8");
  } catch (err) {
    console.error(`backup-mirror log write failed: ${sanitizeBackupError(err)}`);
  }
}

const { envPath } = parseArgs(process.argv.slice(2));
let env: Record<string, string | undefined> = process.env;
let logPath = process.env.BACKUP_MIRROR_LOG;
let notifyEnabled = process.env.BACKUP_MIRROR_NOTIFY !== "0";

const fail = async (reason: string) => {
  const line = `${new Date().toISOString()} backup-mirror FAILED: ${reason}`;
  await recordLog(logPath, line, true);
  if (notifyEnabled) notifyMacOS("Ursa Backup Mirror Failed", reason);
  process.exit(1);
};

try {
  if (envPath) env = await loadEnvFile(envPath, process.env);
  logPath = env.BACKUP_MIRROR_LOG;
  notifyEnabled = env.BACKUP_MIRROR_NOTIFY !== "0";

  const store = s3Store(env);
  const dir = env.BACKUP_MIRROR_DIR;
  if (!store || !dir) {
    await fail(
      "set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY and BACKUP_MIRROR_DIR",
    );
  }

  const keepDaily = optionalNumber(env.BACKUP_MIRROR_KEEP_DAILY);
  const keepMonthly = optionalNumber(env.BACKUP_MIRROR_KEEP_MONTHLY);
  const maxAgeHours = optionalNumber(env.BACKUP_MIRROR_MAX_AGE_HOURS);

  const r = await syncBackupsToDir({
    store: store!,
    dir: dir!,
    keepDaily,
    keepMonthly,
    maxAgeHours,
  });

  const stamp = new Date().toISOString();
  if (r.stale) {
    const ageText =
      r.latestAgeHours === null ? "no backups in bucket" : `${Math.round(r.latestAgeHours)}h old`;
    const limit = maxAgeHours ?? 48;
    const msg = `newest backup (${r.latest ?? "none"}) is ${ageText} (limit ${limit}h)`;
    await recordLog(
      logPath,
      `${stamp} backup-mirror STALE: ${msg}; downloaded=${r.downloaded.length} kept=${r.kept.length}`,
      true,
    );
    if (notifyEnabled) notifyMacOS("Ursa Backup Stale", msg);
    process.exit(1);
  }

  await recordLog(
    logPath,
    `${stamp} backup-mirror ok: downloaded=${r.downloaded.length} skipped=${r.skipped.length} pruned=${r.pruned.length} kept=${r.kept.length} bytes=${r.bytesDownloaded} latest=${r.latest ?? "none"}`,
    false,
  );
} catch (err) {
  await fail(sanitizeBackupError(err));
}

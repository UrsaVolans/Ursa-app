// Encrypted backups by hand (#266). Needs S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID,
// S3_SECRET_ACCESS_KEY and BACKUP_PASSPHRASE in the environment (from the password manager):
//   bun prod/backup-cli.ts list                         backups in the bucket, oldest first
//   bun prod/backup-cli.ts now                          make and upload one now (needs DATABASE_URL)
//   bun prod/backup-cli.ts fetch <name|latest> <file>   download + decrypt to <file>.dump and <file>.json
//   bun prod/backup-cli.ts verify <file.json> <url>     compare a restored database with the counts
// Restore a fetched dump into an EMPTY database, then verify:
//   pg_restore --no-owner --no-privileges --dbname=<empty-database-url> <file>.dump
import {
  backupToStore,
  fetchBackup,
  listBackups,
  Sealer,
  s3Store,
  verifyRestore,
  type Manifest,
} from "./backup";

const [cmd, a, b] = process.argv.slice(2);
const store = s3Store();
const passphrase = process.env.BACKUP_PASSPHRASE ?? "";

if (cmd === "verify" && a && b) {
  const manifest = (await Bun.file(a).json()) as Manifest;
  const v = await verifyRestore(b, manifest);
  console.log(
    v.ok
      ? `verified: all ${Object.keys(manifest.counts).length} tables match the backup's row counts`
      : `PROBLEMS:\n${v.problems.join("\n")}`,
  );
  process.exit(v.ok ? 0 : 1);
}
if (!store || !passphrase) {
  console.error(
    "set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY and BACKUP_PASSPHRASE",
  );
  process.exit(2);
}
const sealer = new Sealer(passphrase);

if (cmd === "list") {
  for (const n of await listBackups(store)) console.log(n);
} else if (cmd === "now") {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is not set");
  const keep = Number(process.env.BACKUP_KEEP || 14);
  console.log(
    await backupToStore({
      store,
      sealer,
      databaseUrl,
      build: process.env.BUILD_ID || "manual",
      keep,
    }),
  );
} else if (cmd === "fetch" && a && b) {
  const name = a === "latest" ? (await listBackups(store)).at(-1) : a;
  if (!name) throw new Error("the bucket has no backups yet");
  const { manifest, dump } = await fetchBackup(store, sealer, name);
  await Bun.write(`${b}.dump`, dump);
  await Bun.write(`${b}.json`, JSON.stringify(manifest, null, 2));
  console.log(
    `fetched ${name}: ${dump.length} bytes, ${Object.keys(manifest.counts).length} tables → ${b}.dump`,
  );
} else {
  console.error(
    "usage: bun prod/backup-cli.ts list | now | fetch <name|latest> <file> | verify <file.json> <url>",
  );
  process.exit(2);
}

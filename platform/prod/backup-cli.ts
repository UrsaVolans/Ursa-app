// Encrypted backups by hand (#266, #531). Environment variables come from the password manager:
//   bun prod/backup-cli.ts list                         backups in the bucket (needs S3_*)
//   bun prod/backup-cli.ts now                          make and upload one now (S3_*, BACKUP_PASSPHRASE, DATABASE_URL)
//   bun prod/backup-cli.ts fetch <name|latest> <file>   download + decrypt to <file>.dump and <file>.json (S3_*, BACKUP_PASSPHRASE)
//   bun prod/backup-cli.ts open <file.enc> <out>        decrypt a local .enc copy to <out>.dump and <out>.json (BACKUP_PASSPHRASE only)
//   bun prod/backup-cli.ts verify <file.json> <url>     compare a restored database with the counts
// Restore a dump into an EMPTY database, then verify:
//   pg_restore --no-owner --no-privileges --dbname=<empty-database-url> <out>.dump
import { basename } from "node:path";
import {
  backupTime,
  backupToStore,
  fetchBackup,
  listBackups,
  openBackup,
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

if (cmd === "open" && a && b) {
  if (!passphrase) {
    console.error("set BACKUP_PASSPHRASE");
    process.exit(2);
  }
  const sealer = new Sealer(passphrase);
  const sealed = new Uint8Array(await Bun.file(a).arrayBuffer());
  const base = basename(a);
  const stem = base.endsWith(".enc") ? base.slice(0, -".enc".length) : "";
  const expectedName = backupTime(stem) ? stem : undefined;
  const { manifest, dump } = await openBackup(sealed, sealer, expectedName);
  await Bun.write(`${b}.dump`, dump);
  await Bun.write(`${b}.json`, JSON.stringify(manifest, null, 2));
  console.log(
    `opened ${manifest.name}: ${dump.length} bytes, ${Object.keys(manifest.counts).length} tables → ${b}.dump`,
  );
  process.exit(0);
}

if (cmd === "list") {
  if (!store) {
    console.error("set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY");
    process.exit(2);
  }
  for (const n of await listBackups(store)) console.log(n);
  process.exit(0);
}

if ((cmd === "now" || (cmd === "fetch" && a && b)) && (!store || !passphrase)) {
  console.error(
    "set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY and BACKUP_PASSPHRASE",
  );
  process.exit(2);
}

if (cmd === "now") {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is not set");
  const keep = Number(process.env.BACKUP_KEEP || 14);
  console.log(
    await backupToStore({
      store: store!,
      sealer: new Sealer(passphrase),
      databaseUrl,
      build: process.env.BUILD_ID || "manual",
      keep,
    }),
  );
} else if (cmd === "fetch" && a && b) {
  const name = a === "latest" ? (await listBackups(store!)).at(-1) : a;
  if (!name) throw new Error("the bucket has no backups yet");
  const { manifest, dump } = await fetchBackup(store!, new Sealer(passphrase), name);
  await Bun.write(`${b}.dump`, dump);
  await Bun.write(`${b}.json`, JSON.stringify(manifest, null, 2));
  console.log(
    `fetched ${name}: ${dump.length} bytes, ${Object.keys(manifest.counts).length} tables → ${b}.dump`,
  );
} else {
  console.error(
    "usage: bun prod/backup-cli.ts list | now | fetch <name|latest> <file> | open <file.enc> <out> | verify <file.json> <url>",
  );
  process.exit(2);
}

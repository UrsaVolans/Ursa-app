// Encrypted off-server database backups (#266): pg_dump of schema `ursa` → AES-256-GCM → S3/R2.
//
// The dump runs inside an exported REPEATABLE READ snapshot, so the per-table row counts stored
// with it describe exactly the dumped data; a restore is checked against them. Everything is
// encrypted in this process with a key derived (scrypt) from BACKUP_PASSPHRASE before upload,
// so the bucket holds only opaque objects: backups/ursa-<stamp>.enc. Retention keeps BACKUP_KEEP.
// Logs carry names, sizes and counts only — never data, URLs or secrets.
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from "node:crypto";
import postgres from "postgres";

const MAGIC = Buffer.from("URB1");
const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const SCHEMA = "ursa";

/** The few bucket operations used here; S3 in production, a Map in tests. */
export type ObjectStore = {
  put(key: string, data: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  list(prefix: string): Promise<string[]>;
  remove(key: string): Promise<void>;
};

/** Subset of ObjectStore used by read-only operations (listing, fetching, local mirroring). */
export type ReadOnlyObjectStore = Pick<ObjectStore, "get" | "list">;

/** Quick structural check (no passphrase required) that bytes carry the Ursa backup header. */
export function isEncryptedBackup(data: Uint8Array): boolean {
  return data.length >= 48 && Buffer.from(data.buffer, data.byteOffset, 4).equals(MAGIC);
}

export function s3Store(env: Record<string, string | undefined> = process.env): ObjectStore | null {
  const { S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = env;
  if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) return null;
  const client = new Bun.S3Client({
    endpoint: new URL(S3_ENDPOINT).origin,
    bucket: S3_BUCKET,
    accessKeyId: S3_ACCESS_KEY_ID,
    secretAccessKey: S3_SECRET_ACCESS_KEY,
    region: "auto",
  });
  return {
    put: async (key, data) => void (await client.write(key, data)),
    get: async (key) => new Uint8Array(await client.file(key).arrayBuffer()),
    remove: (key) => client.delete(key),
    async list(prefix) {
      const keys: string[] = [];
      let continuationToken: string | undefined;
      do {
        const page = await client.list({ prefix, maxKeys: 1000, continuationToken });
        for (const o of page.contents ?? []) keys.push(o.key);
        continuationToken = page.isTruncated ? page.nextContinuationToken : undefined;
      } while (continuationToken);
      return keys;
    },
  };
}

const deriveKey = (passphrase: string, salt: Buffer) =>
  new Promise<Buffer>((ok, fail) =>
    scrypt(passphrase, salt, 32, SCRYPT, (e, k) => (e ? fail(e) : ok(k))),
  );

/** Encrypts and decrypts backup objects. Layout: magic | salt(16) | iv(12) | tag(16) | data. */
export class Sealer {
  private keys = new Map<string, Promise<Buffer>>();
  private salt = randomBytes(16);
  constructor(private passphrase: string) {
    if (passphrase.length < 16) throw new Error("BACKUP_PASSPHRASE must be at least 16 characters");
  }
  private key(salt: Buffer) {
    const id = salt.toString("hex");
    if (!this.keys.has(id)) this.keys.set(id, deriveKey(this.passphrase, salt));
    return this.keys.get(id)!;
  }
  async seal(plain: Uint8Array) {
    const iv = randomBytes(12);
    const c = createCipheriv("aes-256-gcm", await this.key(this.salt), iv);
    c.setAAD(MAGIC);
    const body = Buffer.concat([c.update(plain), c.final()]);
    return new Uint8Array(Buffer.concat([MAGIC, this.salt, iv, c.getAuthTag(), body]));
  }
  async open(sealed: Uint8Array) {
    const b = Buffer.from(sealed);
    if (!isEncryptedBackup(b)) {
      throw new Error("not an encrypted Ursa backup");
    }
    const d = createDecipheriv(
      "aes-256-gcm",
      await this.key(b.subarray(4, 20)),
      b.subarray(20, 32),
    );
    d.setAAD(MAGIC);
    d.setAuthTag(b.subarray(32, 48));
    try {
      return new Uint8Array(Buffer.concat([d.update(b.subarray(48)), d.final()]));
    } catch {
      throw new Error("cannot decrypt: wrong BACKUP_PASSPHRASE or damaged object");
    }
  }
}

export type Manifest = {
  format: 1;
  name: string;
  createdAt: string;
  build: string;
  /** Exact row count per table in schema `ursa`, taken in the dumped snapshot. */
  counts: Record<string, number>;
  dumpBytes: number;
};

/** One object = 4-byte manifest length | manifest JSON | pg_dump custom-format bytes. */
export function pack(manifest: Manifest, dump: Uint8Array) {
  const head = new TextEncoder().encode(JSON.stringify(manifest));
  const out = new Uint8Array(4 + head.length + dump.length);
  new DataView(out.buffer).setUint32(0, head.length);
  out.set(head, 4);
  out.set(dump, 4 + head.length);
  return out;
}

export function unpack(data: Uint8Array) {
  const n = new DataView(data.buffer, data.byteOffset).getUint32(0);
  const manifest = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + n))) as Manifest;
  const dump = data.subarray(4 + n);
  if (manifest.format !== 1 || dump.length !== manifest.dumpBytes) {
    throw new Error("backup contents do not match their manifest");
  }
  return { manifest, dump };
}

export const backupKey = (name: string) => `backups/${name}.enc`;

export function backupName(now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\..+/, "").replace("T", "-");
  return `ursa-${stamp}`;
}

/** Backup names in the bucket, oldest first. */
export async function listBackups(store: Pick<ObjectStore, "list">) {
  return (await store.list("backups/"))
    .filter((k) => k.endsWith(".enc"))
    .map((k) => k.slice("backups/".length, -".enc".length))
    .sort();
}

/** Time of the newest backup in the bucket, parsed from its name. */
export function backupTime(name: string) {
  const m = /^ursa-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/.exec(name);
  return m ? new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`) : null;
}

/** libpq environment for pg_dump, so the password never appears in the process arguments. */
export function pgEnv(databaseUrl: string): Record<string, string> {
  const u = new URL(databaseUrl);
  const env: Record<string, string> = {
    PGHOST: u.hostname,
    PGPORT: u.port || "5432",
    PGUSER: decodeURIComponent(u.username),
    PGPASSWORD: decodeURIComponent(u.password),
    PGDATABASE: decodeURIComponent(u.pathname.slice(1)),
  };
  const ssl = u.searchParams.get("sslmode");
  if (ssl) env.PGSSLMODE = ssl;
  return env;
}

const pgEnvBase = () => ({ PATH: process.env.PATH ?? "/usr/bin:/bin" });

/** Dumps schema `ursa` in one consistent snapshot and counts its rows in that same snapshot. */
export async function dumpDatabase(databaseUrl: string) {
  const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });
  try {
    return await sql.begin("isolation level repeatable read read only", async (tx) => {
      const [{ snapshot }] = await tx<
        { snapshot: string }[]
      >`select pg_export_snapshot() as snapshot`;
      const tables = await tx<{ name: string }[]>`
        select table_name as name from information_schema.tables
        where table_schema = ${SCHEMA} and table_type = 'BASE TABLE' order by table_name`;
      const counts: Record<string, number> = {};
      for (const { name } of tables) {
        const [{ n }] = await tx.unsafe<{ n: number }[]>(
          `select count(*)::int as n from "${SCHEMA}"."${name.replaceAll('"', '""')}"`,
        );
        counts[name] = n;
      }
      const proc = Bun.spawn(
        [
          "pg_dump",
          "--format=custom",
          "--compress=6",
          `--schema=${SCHEMA}`,
          "--no-owner",
          "--no-privileges",
          `--snapshot=${snapshot}`,
        ],
        { env: { ...pgEnvBase(), ...pgEnv(databaseUrl) }, stdout: "pipe", stderr: "pipe" },
      );
      const [dump, err, code] = await Promise.all([
        new Response(proc.stdout).bytes(),
        new Response(proc.stderr).text(),
        proc.exited,
      ]);
      if (code !== 0)
        throw new Error(`pg_dump exited with ${code}: ${err.split("\n")[0]?.slice(0, 200)}`);
      return { dump, counts };
    });
  } finally {
    await sql.end();
  }
}

/** Makes one encrypted backup, uploads it, then keeps only the newest `keep` copies. */
export async function backupToStore(opts: {
  store: ObjectStore;
  sealer: Sealer;
  databaseUrl: string;
  build: string;
  keep: number;
  dump?: typeof dumpDatabase;
  now?: Date;
}) {
  const name = backupName(opts.now);
  const { dump, counts } = await (opts.dump ?? dumpDatabase)(opts.databaseUrl);
  const manifest: Manifest = {
    format: 1,
    name,
    createdAt: (opts.now ?? new Date()).toISOString(),
    build: opts.build,
    counts,
    dumpBytes: dump.length,
  };
  await opts.store.put(backupKey(name), await opts.sealer.seal(pack(manifest, dump)));
  const names = await listBackups(opts.store);
  const drop = names.slice(0, Math.max(0, names.length - opts.keep));
  for (const n of drop) await opts.store.remove(backupKey(n));
  return { name, bytes: dump.length, tables: Object.keys(counts).length, removed: drop.length };
}

/** Decrypts and unpacks an encrypted backup blob (from S3 or a local `.enc` copy). */
export async function openBackup(sealed: Uint8Array, sealer: Sealer, expectedName?: string) {
  const { manifest, dump } = unpack(await sealer.open(sealed));
  if (expectedName && manifest.name !== expectedName) {
    throw new Error(`unexpected backup contents: ${expectedName}`);
  }
  return { manifest, dump };
}

/** Downloads and decrypts one backup. */
export async function fetchBackup(store: ReadOnlyObjectStore, sealer: Sealer, name: string) {
  return openBackup(await store.get(backupKey(name)), sealer, name);
}

/** Redacts URLs and bounds length so logs and notifications never leak credentials. */
export function sanitizeBackupError(err: unknown): string {
  const e = err instanceof Error ? err : new Error(String(err));
  const msg = e.message
    .replace(/\w+:\/\/\S+/g, "<url>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  return `${e.name}: ${msg}`;
}

/** Compares a restored database with the counts recorded at dump time. */
export async function verifyRestore(databaseUrl: string, manifest: Manifest) {
  const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });
  try {
    const problems: string[] = [];
    for (const [table, want] of Object.entries(manifest.counts)) {
      const rows = await sql
        .unsafe<{ n: number }[]>(
          `select count(*)::int as n from "${SCHEMA}"."${table.replaceAll('"', '""')}"`,
        )
        .catch(() => null);
      if (!rows) problems.push(`${table}: missing`);
      else if (rows[0]!.n !== want) problems.push(`${table}: ${rows[0]!.n} rows, expected ${want}`);
    }
    return { ok: problems.length === 0, problems };
  } finally {
    await sql.end();
  }
}

/** Scheduler for prod/server.ts: backs up when the newest copy is older than `everyHours`. */
export function startBackups(env: Record<string, string | undefined> = process.env) {
  const store = s3Store(env);
  const passphrase = env.BACKUP_PASSPHRASE ?? "";
  const databaseUrl = env.DATABASE_URL ?? "";
  if (!store || !passphrase || !databaseUrl) {
    const missing = !store ? "S3_* settings" : !passphrase ? "BACKUP_PASSPHRASE" : "DATABASE_URL";
    console.warn(`backups: off (${missing} not set)`);
    return null;
  }
  const sealer = new Sealer(passphrase);
  const everyHours = Number(env.BACKUP_EVERY_HOURS || 24);
  const keep = Number(env.BACKUP_KEEP || 14);
  const build = env.BUILD_ID || "unknown";
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const last = (await listBackups(store)).at(-1);
      const at = last ? backupTime(last) : null;
      if (at && Date.now() - at.getTime() < everyHours * 3600e3 * 0.95) return;
      const r = await backupToStore({ store, sealer, databaseUrl, build, keep });
      console.log(
        `backup uploaded: ${r.name} (${r.bytes} bytes, ${r.tables} tables, ${r.removed} old removed)`,
      );
    } catch (e) {
      console.error(`backup failed: ${sanitizeBackupError(e)}`);
    } finally {
      running = false;
    }
  };
  void tick();
  return setInterval(tick, 3600e3);
}

// Encrypted backups (#266): encryption, the backup object format, retention, and — where a
// PostgreSQL 18+ pg_dump is installed — a real dump restored into an empty database.
import { describe, expect, test } from "bun:test";
import postgres from "postgres";
import {
  backupName,
  backupTime,
  backupToStore,
  fetchBackup,
  isEncryptedBackup,
  listBackups,
  openBackup,
  pack,
  pgEnv,
  sanitizeBackupError,
  Sealer,
  unpack,
  verifyRestore,
  dumpDatabase,
  type Manifest,
  type ObjectStore,
} from "./backup";

const PASS = "a long test passphrase for backups";

function memStore() {
  const m = new Map<string, Uint8Array>();
  const store: ObjectStore = {
    put: async (k, d) => void m.set(k, d),
    get: async (k) => {
      const v = m.get(k);
      if (!v) throw new Error(`no such key ${k}`);
      return v;
    },
    list: async (p) => [...m.keys()].filter((k) => k.startsWith(p)).sort(),
    remove: async (k) => void m.delete(k),
  };
  return { m, store };
}

const fakeDump = (text: string) => async () => ({
  dump: new TextEncoder().encode(`PGDMP fictitious ${text}`),
  counts: { tasks: 3, notes: 1 },
});

describe("encryption", () => {
  test("round-trips and hides the content", async () => {
    const s = new Sealer(PASS);
    const plain = new TextEncoder().encode("Fictitious task: water the birch");
    const sealed = await s.seal(plain);
    expect(Buffer.from(sealed).includes(Buffer.from("birch"))).toBe(false);
    expect(await new Sealer(PASS).open(sealed)).toEqual(plain);
  });

  test("a wrong passphrase or a damaged object is refused", async () => {
    const sealed = await new Sealer(PASS).seal(new Uint8Array([1, 2, 3]));
    await expect(new Sealer("another long passphrase").open(sealed)).rejects.toThrow(
      /cannot decrypt/,
    );
    const bad = Uint8Array.from(sealed);
    bad[bad.length - 1]! ^= 1;
    await expect(new Sealer(PASS).open(bad)).rejects.toThrow(/cannot decrypt/);
    expect(() => new Sealer("short")).toThrow(/16 characters/);
  });
});

describe("backup objects", () => {
  test("pack and unpack keep the manifest and dump together", () => {
    const dump = new Uint8Array([5, 6, 7]);
    const manifest: Manifest = {
      format: 1,
      name: "ursa-20261221-030000",
      createdAt: "2026-12-21T03:00:00.000Z",
      build: "test",
      counts: { tasks: 2 },
      dumpBytes: 3,
    };
    const back = unpack(pack(manifest, dump));
    expect(back.manifest).toEqual(manifest);
    expect(back.dump).toEqual(dump);
    expect(() => unpack(pack({ ...manifest, dumpBytes: 9 }, dump))).toThrow(/manifest/);
  });

  test("names sort by time and parse back", () => {
    const at = new Date("2026-12-21T03:04:05.678Z");
    expect(backupName(at)).toBe("ursa-20261221-030405");
    expect(backupTime("ursa-20261221-030405")?.toISOString()).toBe("2026-12-21T03:04:05.000Z");
    expect(backupTime("something-else")).toBeNull();
  });

  test("pg_dump gets the connection from the environment, not the arguments", () => {
    expect(pgEnv("postgres://ursa:p%40ss@db.internal:5433/ursa?sslmode=require")).toEqual({
      PGHOST: "db.internal",
      PGPORT: "5433",
      PGUSER: "ursa",
      PGPASSWORD: "p@ss",
      PGDATABASE: "ursa",
      PGSSLMODE: "require",
    });
  });
});

describe("upload and retention", () => {
  test("uploads encrypted copies, keeps the newest, and fetches one back", async () => {
    const { m, store } = memStore();
    const sealer = new Sealer(PASS);
    for (let day = 1; day <= 4; day++) {
      await backupToStore({
        store,
        sealer,
        databaseUrl: "postgres://unused",
        build: "test",
        keep: 3,
        dump: fakeDump(`day ${day}`),
        now: new Date(`2026-12-0${day}T03:00:00Z`),
      });
    }
    expect(await listBackups(store)).toEqual([
      "ursa-20261202-030000",
      "ursa-20261203-030000",
      "ursa-20261204-030000",
    ]);
    const all = Buffer.concat([...m.values()].map((v) => Buffer.from(v)));
    expect(all.includes(Buffer.from("fictitious"))).toBe(false);
    const got = await fetchBackup(store, new Sealer(PASS), "ursa-20261204-030000");
    expect(new TextDecoder().decode(got.dump)).toBe("PGDMP fictitious day 4");
    expect(got.manifest.counts).toEqual({ tasks: 3, notes: 1 });

    // Local `.enc` copy decrypts offline without touching the remote store.
    const raw = m.get("backups/ursa-20261204-030000.enc")!;
    expect(isEncryptedBackup(raw)).toBe(true);
    expect(isEncryptedBackup(new TextEncoder().encode("not a backup"))).toBe(false);
    const local = await openBackup(raw, new Sealer(PASS), "ursa-20261204-030000");
    expect(local.manifest.name).toBe("ursa-20261204-030000");
    expect(new TextDecoder().decode(local.dump)).toBe("PGDMP fictitious day 4");
    await expect(openBackup(raw, new Sealer(PASS), "ursa-20261203-030000")).rejects.toThrow(
      /unexpected backup contents/,
    );

    expect(
      sanitizeBackupError(new Error("failed connecting to https://key:secret@r2.example/bucket")),
    ).toBe("Error: failed connecting to <url>");
  });
});

// A real pg_dump → pg_restore round trip. Runs where pg_dump 18+ is on PATH (the production
// image has it); CI runners with an older client skip it rather than fail on a version mismatch.
const pgDumpMajor = (() => {
  try {
    const out = Bun.spawnSync(["pg_dump", "--version"]).stdout.toString();
    return Number(/(\d+)\.\d+/.exec(out)?.[1] ?? 0);
  } catch {
    return 0;
  }
})();
const databaseUrl = process.env.DATABASE_URL;

describe.skipIf(pgDumpMajor < 18 || !databaseUrl)("pg_dump round trip", () => {
  test("a dump restores into an empty database with identical row counts", async () => {
    const { dump, counts } = await dumpDatabase(databaseUrl!);
    expect(Object.keys(counts).length).toBeGreaterThan(5);
    const restoreDb = "ursa_backup_restore_test";
    const admin = postgres(databaseUrl!, { max: 1, onnotice: () => {} });
    await admin.unsafe(`drop database if exists ${restoreDb}`);
    await admin.unsafe(`create database ${restoreDb}`);
    await admin.end();
    const target = new URL(databaseUrl!);
    target.pathname = `/${restoreDb}`;
    const file = `${process.env.TMPDIR ?? "/tmp"}/ursa-backup-test-${Date.now()}.dump`;
    await Bun.write(file, dump);
    const r = Bun.spawnSync([
      "pg_restore",
      "--no-owner",
      "--no-privileges",
      `--dbname=${target}`,
      file,
    ]);
    expect(r.stderr.toString()).toBe("");
    expect(r.exitCode).toBe(0);
    const manifest: Manifest = {
      format: 1,
      name: "t",
      createdAt: "",
      build: "",
      counts,
      dumpBytes: dump.length,
    };
    const v = await verifyRestore(target.toString(), manifest);
    expect(v.problems).toEqual([]);
  });
});

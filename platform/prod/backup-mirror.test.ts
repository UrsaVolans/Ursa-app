// Local encrypted backup mirror (#531): read-only sync, retention, env parsing, and safety checks.
import { describe, expect, test } from "bun:test";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  backupKey,
  openBackup,
  pack,
  Sealer,
  type Manifest,
  type ReadOnlyObjectStore,
} from "./backup";
import { loadEnvFile, parseEnvFile, planLocalRetention, syncBackupsToDir } from "./backup-mirror";

const PASS = "a long test passphrase for mirror";

async function makeEncryptedBackup(name: string, text: string) {
  const dump = new TextEncoder().encode(`PGDMP fictitious ${text}`);
  const manifest: Manifest = {
    format: 1,
    name,
    createdAt: "2026-12-21T03:00:00.000Z",
    build: "test",
    counts: { tasks: 2 },
    dumpBytes: dump.length,
  };
  return new Sealer(PASS).seal(pack(manifest, dump));
}

function readOnlyMemStore(initial: Record<string, Uint8Array>) {
  const m = new Map<string, Uint8Array>(Object.entries(initial));
  const store: ReadOnlyObjectStore & { put(): never; remove(): never } = {
    get: async (k) => {
      const v = m.get(k);
      if (!v) throw new Error(`missing key ${k}`);
      return v;
    },
    list: async (p) => [...m.keys()].filter((k) => k.startsWith(p)).sort(),
    put: () => {
      throw new Error("read-only store must never be written");
    },
    remove: () => {
      throw new Error("read-only store must never be deleted from");
    },
  };
  return { m, store };
}

describe("planLocalRetention", () => {
  test("keeps the newest N daily copies plus the latest copy of each calendar month", () => {
    const names: string[] = [];
    // Generate 65 daily backups across Oct, Nov, Dec 2026.
    const start = new Date("2026-10-15T03:00:00Z").getTime();
    for (let i = 0; i < 65; i++) {
      const d = new Date(start + i * 24 * 3600e3);
      const stamp = d.toISOString().replace(/[-:]/g, "").replace(/\..+/, "").replace("T", "-");
      names.push(`ursa-${stamp}`);
    }
    const { keep, prune } = planLocalRetention(names, { keepDaily: 30 });
    // Newest 30 are kept (Nov 19 .. Dec 18), plus latest of Oct (Oct 31). Nov 30 & Dec 18 are already in the newest 30.
    expect(keep).toContain("ursa-20261031-030000");
    expect(keep).toContain(names[names.length - 1]!);
    expect(keep).toContain(names[names.length - 30]!);
    expect(keep.length).toBe(31);
    expect(prune.length).toBe(34);
    expect(prune).not.toContain("ursa-20261031-030000");
  });

  test("supports capping kept calendar months and ignores unrecognized names", () => {
    const names = [
      "ursa-20260731-030000",
      "ursa-20260831-030000",
      "ursa-20260930-030000",
      "ursa-20261031-030000",
      "ursa-20261130-030000",
      "ursa-20261201-030000",
      "ursa-20261202-030000",
      "notes.txt",
    ];
    const { keep, prune } = planLocalRetention(names, { keepDaily: 2, keepMonthly: 3 });
    expect(keep).toEqual([
      "ursa-20261031-030000",
      "ursa-20261130-030000",
      "ursa-20261201-030000",
      "ursa-20261202-030000",
    ]);
    expect(prune).toEqual(["ursa-20260731-030000", "ursa-20260831-030000", "ursa-20260930-030000"]);
  });
});

describe("parseEnvFile", () => {
  test("parses comments, quotes, export prefixes, and values with =", () => {
    const parsed = parseEnvFile(`
      # comment
      S3_ENDPOINT=https://acct.r2.cloudflarestorage.com
      export S3_BUCKET="ursa-backups"
      S3_SECRET_ACCESS_KEY='abc=def==123'
      BACKUP_MIRROR_DIR="/Users/test/Backups/Ursa"
    `);
    expect(parsed).toEqual({
      S3_ENDPOINT: "https://acct.r2.cloudflarestorage.com",
      S3_BUCKET: "ursa-backups",
      S3_SECRET_ACCESS_KEY: "abc=def==123",
      BACKUP_MIRROR_DIR: "/Users/test/Backups/Ursa",
    });
  });

  test("loadEnvFile lets explicit environment variables override file values", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ursa-env-test-"));
    try {
      const file = join(dir, "mirror.env");
      await Bun.write(file, "S3_BUCKET=from-file\nBACKUP_MIRROR_DIR=/from/file\n");
      const merged = await loadEnvFile(file, { S3_BUCKET: "from-env", BACKUP_MIRROR_DIR: "" });
      expect(merged.S3_BUCKET).toBe("from-env");
      expect(merged.BACKUP_MIRROR_DIR).toBe("/from/file");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("syncBackupsToDir", () => {
  test("mirrors encrypted copies verbatim with read-only store, is idempotent, and decrypts offline", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ursa-mirror-test-"));
    try {
      const b1 = await makeEncryptedBackup("ursa-20261221-030000", "day 1");
      const b2 = await makeEncryptedBackup("ursa-20261222-030000", "day 2");
      const { store } = readOnlyMemStore({
        [backupKey("ursa-20261221-030000")]: b1,
        [backupKey("ursa-20261222-030000")]: b2,
      });

      const first = await syncBackupsToDir({
        store,
        dir,
        now: new Date("2026-12-22T12:00:00Z"),
      });
      expect(first.downloaded).toEqual(["ursa-20261221-030000", "ursa-20261222-030000"]);
      expect(first.skipped).toEqual([]);
      expect(first.pruned).toEqual([]);
      expect(first.stale).toBe(false);
      expect(first.bytesDownloaded).toBe(b1.length + b2.length);

      // Local bytes match ciphertext verbatim and open offline with BACKUP_PASSPHRASE.
      const diskBytes = new Uint8Array(
        await Bun.file(join(dir, "ursa-20261222-030000.enc")).arrayBuffer(),
      );
      expect(diskBytes).toEqual(b2);
      const opened = await openBackup(diskBytes, new Sealer(PASS), "ursa-20261222-030000");
      expect(new TextDecoder().decode(opened.dump)).toBe("PGDMP fictitious day 2");

      // Second run skips already-mirrored copies.
      const second = await syncBackupsToDir({
        store,
        dir,
        now: new Date("2026-12-22T18:00:00Z"),
      });
      expect(second.downloaded).toEqual([]);
      expect(second.skipped).toEqual(["ursa-20261221-030000", "ursa-20261222-030000"]);
      expect(second.bytesDownloaded).toBe(0);
      expect(second.stale).toBe(false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("prunes only expired backups while preserving unrelated files and monthly anchors", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ursa-mirror-prune-"));
    try {
      const dummy = await makeEncryptedBackup("ursa-20261204-030000", "sample");
      // Pre-populate older local backups (Oct 15, Oct 31, Dec 01, Dec 02) plus a non-backup file.
      await Bun.write(join(dir, "ursa-20261015-030000.enc"), dummy);
      await Bun.write(join(dir, "ursa-20261031-030000.enc"), dummy);
      await Bun.write(join(dir, "ursa-20261201-030000.enc"), dummy);
      await Bun.write(join(dir, "ursa-20261202-030000.enc"), dummy);
      await Bun.write(join(dir, "README.txt"), "do not delete");

      const { store } = readOnlyMemStore({
        [backupKey("ursa-20261203-030000")]: await makeEncryptedBackup(
          "ursa-20261203-030000",
          "dec 3",
        ),
        [backupKey("ursa-20261204-030000")]: dummy,
      });

      const res = await syncBackupsToDir({
        store,
        dir,
        keepDaily: 2,
        now: new Date("2026-12-04T10:00:00Z"),
      });
      expect(res.kept).toEqual([
        "ursa-20261031-030000",
        "ursa-20261203-030000",
        "ursa-20261204-030000",
      ]);
      expect(res.pruned).toEqual([
        "ursa-20261015-030000",
        "ursa-20261201-030000",
        "ursa-20261202-030000",
      ]);

      const files = (await readdir(dir)).sort();
      expect(files).toEqual([
        "README.txt",
        "ursa-20261031-030000.enc",
        "ursa-20261203-030000.enc",
        "ursa-20261204-030000.enc",
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("refuses corrupt remote objects without writing or pruning local files", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ursa-mirror-bad-"));
    try {
      const valid = await makeEncryptedBackup("ursa-20261201-030000", "good");
      await Bun.write(join(dir, "ursa-20261201-030000.enc"), valid);

      const { store } = readOnlyMemStore({
        [backupKey("ursa-20261202-030000")]: new TextEncoder().encode("<html>error</html>"),
      });

      await expect(
        syncBackupsToDir({
          store,
          dir,
          keepDaily: 1,
          now: new Date("2026-12-02T10:00:00Z"),
        }),
      ).rejects.toThrow(/refusing invalid backup object/);

      // Existing local backup is untouched and no corrupt file was saved.
      expect(await readdir(dir)).toEqual(["ursa-20261201-030000.enc"]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("flags stale backups when the newest copy exceeds maxAgeHours", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ursa-mirror-stale-"));
    try {
      const old = await makeEncryptedBackup("ursa-20261210-030000", "old");
      const { store } = readOnlyMemStore({
        [backupKey("ursa-20261210-030000")]: old,
      });

      const res = await syncBackupsToDir({
        store,
        dir,
        maxAgeHours: 48,
        now: new Date("2026-12-13T04:00:00Z"),
      });
      expect(res.stale).toBe(true);
      expect(Math.round(res.latestAgeHours!)).toBe(73);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("backup-cli open", () => {
  test("decrypts a local .enc file offline using only BACKUP_PASSPHRASE", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ursa-cli-open-"));
    try {
      const name = "ursa-20261222-030000";
      const encPath = join(dir, `${name}.enc`);
      const outPrefix = join(dir, "restored");
      await Bun.write(encPath, await makeEncryptedBackup(name, "offline restore"));

      const proc = Bun.spawnSync(["bun", "prod/backup-cli.ts", "open", encPath, outPrefix], {
        cwd: join(import.meta.dir, ".."),
        env: { PATH: process.env.PATH ?? "", BACKUP_PASSPHRASE: PASS },
        stdout: "pipe",
        stderr: "pipe",
      });
      expect(proc.exitCode).toBe(0);
      expect(await Bun.file(`${outPrefix}.dump`).text()).toBe("PGDMP fictitious offline restore");
      const manifest = (await Bun.file(`${outPrefix}.json`).json()) as Manifest;
      expect(manifest.name).toBe(name);
      expect(manifest.counts).toEqual({ tasks: 2 });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

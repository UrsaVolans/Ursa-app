# Deploying Ursa App

This guide covers deploying the production application from `platform/` using Docker, PostgreSQL, and an HTTPS reverse proxy.

## Requirements

- **PostgreSQL** (version 16 or newer; CI runs against PostgreSQL 18), reachable from the application container over a private network.
- **Docker** (or any OCI-compatible container platform).
- **A reverse proxy with HTTPS** (Caddy, Nginx, Traefik, or a PaaS proxy) forwarding traffic to container port `3000`.
- **A domain name** pointing to the reverse proxy.

## 1. Database setup

Create a PostgreSQL role and database for the application. The role needs the right to **create schemas in its own database**: the first migration runs `create schema if not exists ursa`, and PostgreSQL checks that privilege even when the schema already exists.

Separate database (simplest):

```sql
create role ursa login password '<a long random password — store in runtime secrets>';
create database ursa owner ursa;
```

Shared database:

```sql
create role ursa login password '<a long random password — store in runtime secrets>';
grant connect, create on database <database> to ursa;
```

The first migration creates the `ursa` schema and makes the `ursa` role its owner. Keep the database port private on the internal network; do not expose it publicly.

## 2. Building the image

Build `platform/Dockerfile` using `platform/` as the build context:

```bash
docker build -t ursa-platform ./platform
```

The image runs on Bun (version pinned in `platform/.bun-version` and matched by `ARG BUN_VERSION` in `platform/Dockerfile`). Keep build context scoped to `platform/` rather than the repository root so `COPY package.json bun.lock ./` and `COPY . .` resolve cleanly.

## 3. Environment variables

Provide secrets and configuration only through runtime environment variables, never in the repository and never as Docker build-time secrets (which are not visible to the running server).

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string for the `ursa` role (e.g. `postgres://ursa:<password>@<host>:5432/ursa`) |
| `URSA_PASSWORD` | Yes | Sign-in password, at least 10 characters |
| `URSA_AUTH_SECRET` | For agents | Random string of at least 32 characters for agent OAuth ([tech-spec.md](../tech-spec.md#6-agent-access-mcp)). If empty, the app works without agent connections |
| `URSA_URL` | For agents in production | Public `https://` origin of the app (e.g. `https://ursa.example.com`). In production without `URSA_URL`, agent OAuth stays disabled even when `URSA_AUTH_SECRET` is set |
| `URSA_GITHUB_TOKEN` | For feedback | GitHub token with `Issues` scope only for the "Idea or bug" sheet. If empty, sending reports that it is not configured |
| `URSA_GITHUB_REPO` | For feedback | Target GitHub repository in `owner/name` format for the "Idea or bug" sheet. If empty or invalid, sending reports that it is not configured |
| `PORT` | No | Listening port inside the container; defaults to `3000` |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | For backups | S3-compatible bucket for encrypted database backups (section 7). The endpoint is the origin only, e.g. `https://<account>.r2.cloudflarestorage.com` |
| `BACKUP_PASSPHRASE` | For backups | At least 16 characters; encrypts every backup. Keep a copy outside the server: without it backups cannot be read |
| `BACKUP_EVERY_HOURS`, `BACKUP_KEEP` | No | Backup interval (default `24`) and number of copies kept (default `14`) |

## 4. Startup, migrations, and health check

On every container start, `platform/Dockerfile` runs:

1. `bun prod/migrate.ts` — applies pending Drizzle migrations from `platform/drizzle/` into the `ursa` schema. If the database is unreachable or credentials are invalid, the process exits immediately with a non-zero code so the failure is visible in container logs.
2. `exec bun prod/server.ts` — starts the production server on `PORT` (`3000` by default).

The endpoint `GET /healthz` is unauthenticated and returns `200 ok` with `Cache-Control: no-store`. The `Dockerfile` includes a built-in `HEALTHCHECK` against `http://127.0.0.1:3000/healthz`.

## 5. Reverse proxy and HTTPS

Terminate TLS at the reverse proxy and forward HTTP requests to port `3000`. Configure the proxy to forward two headers:

- **`X-Forwarded-Proto`** (`https`): used to issue `Secure` session cookies and `Strict-Transport-Security` headers.
- **`X-Forwarded-For`**: the proxy must **append** the real client IP to `X-Forwarded-For`. Login rate limiting (`platform/src/server/login-guard.ts`) reads the **last** entry in `X-Forwarded-For`, because earlier entries can be spoofed by clients.

## 6. Example: deploying on Dokploy

As one concrete example, on a PaaS such as Dokploy:

| Setting | Value |
| --- | --- |
| Build type | Dockerfile |
| Build path | `/platform` |
| Docker file | `Dockerfile` |
| Docker context path | **empty** (uses the Dockerfile folder `platform/`; `.` would use the repository root) |
| Watch paths | `platform/**` (avoids rebuilding on documentation changes) |
| Port | `3000` |
| Health check | `/healthz` |

Put all variables from section 3 in **Environment Settings** (runtime environment), not Build-time Secrets, and attach your domain with automatic HTTPS.

## 7. Backups

When `S3_*` and `BACKUP_PASSPHRASE` are set, the server makes encrypted off-server backups by itself (`platform/prod/backup.ts`):

- **What:** `pg_dump` of schema `ursa` (custom format) taken in one consistent snapshot, together with the exact row count of every table in that snapshot. The image includes `pg_dump` 18; its major version must be at least the server's.
- **Encryption:** in the app process, before upload: AES-256-GCM with a key derived by scrypt from `BACKUP_PASSPHRASE`. The bucket stores only opaque objects `backups/ursa-<stamp>.enc`.
- **When:** at start if the newest copy in the bucket is older than `BACKUP_EVERY_HOURS`, then checked hourly. The newest `BACKUP_KEEP` copies are kept. Logs show names, sizes and counts only (`backup uploaded: …` / `backup failed: …`).
- **Bucket access:** a token limited to object read and write on this one bucket.

Manual commands (environment from the password manager, never from files in git):

```bash
cd platform
bun prod/backup-cli.ts list                               # copies, oldest first (needs S3_* only)
bun prod/backup-cli.ts now                                # one backup now (also needs DATABASE_URL)
bun prod/backup-cli.ts fetch latest /tmp/ursa             # → /tmp/ursa.dump and /tmp/ursa.json
bun prod/backup-cli.ts open /path/to/ursa-….enc /tmp/ursa # decrypt a local .enc copy (needs BACKUP_PASSPHRASE only)
```

Restore into an **empty** database (never over the running one), then compare row counts:

```bash
createdb ursa_restore
pg_restore --no-owner --no-privileges --dbname=postgres://…/ursa_restore /tmp/ursa.dump
bun prod/backup-cli.ts verify /tmp/ursa.json postgres://…/ursa_restore
```

To switch production to a restored database, point `DATABASE_URL` at it and redeploy.

### Local mirror on macOS

To keep a second encrypted copy at home (so data survives loss of the Cloudflare account or bucket), mirror `backups/ursa-*.enc` to a local folder using `platform/prod/backup-mirror-cli.ts`:

- **Read-only access:** create a separate R2 API token with **Object Read only** on the backup bucket. The mirror never writes to or deletes from the bucket, and never needs `BACKUP_PASSPHRASE`.
- **Local folder:** pick a local directory that is **not** synced to a third-party cloud drive (for example `~/Backups/Ursa`).
- **Retention:** keeps the newest `BACKUP_MIRROR_KEEP_DAILY` copies (default `30`) plus the latest copy of each calendar month (`BACKUP_MIRROR_KEEP_MONTHLY`, unlimited by default).
- **Visibility:** every run appends a timestamped line to `BACKUP_MIRROR_LOG` (if set) and shows a macOS notification if a run fails or if the newest backup is older than `BACKUP_MIRROR_MAX_AGE_HOURS` (default `48`).

Setup:

1. Create an env file outside the repository with owner-only permissions (`chmod 600 ~/.config/ursa/backup-mirror.env`):

   ```bash
   S3_ENDPOINT=https://<account>.r2.cloudflarestorage.com
   S3_BUCKET=ursa-backups
   S3_ACCESS_KEY_ID=<read-only-key-id>
   S3_SECRET_ACCESS_KEY=<read-only-secret>
   BACKUP_MIRROR_DIR=/Users/<you>/Backups/Ursa
   BACKUP_MIRROR_LOG=/Users/<you>/Library/Logs/ursa-backup-mirror.log
   ```

2. Test a manual run:

   ```bash
   cd platform
   bun prod/backup-mirror-cli.ts --env ~/.config/ursa/backup-mirror.env
   ```

3. Schedule daily runs (including automatic catch-up on wake if the Mac was asleep) by copying `platform/prod/com.ursa.backup-mirror.plist.example` to `~/Library/LaunchAgents/com.ursa.backup-mirror.plist`, replacing `/Users/YOU` and the `bun` path (`which bun`), and loading it:

   ```bash
   launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.ursa.backup-mirror.plist
   ```

### Restoring from a local copy

Decrypting a mirrored `.enc` file works completely offline with only `BACKUP_PASSPHRASE` (no `S3_*` credentials required):

```bash
cd platform
BACKUP_PASSPHRASE='<from password manager>' \
  bun prod/backup-cli.ts open ~/Backups/Ursa/ursa-<stamp>.enc /tmp/ursa
createdb ursa_restore
pg_restore --no-owner --no-privileges --dbname=postgres://…/ursa_restore /tmp/ursa.dump
bun prod/backup-cli.ts verify /tmp/ursa.json postgres://…/ursa_restore
```

Remove the temporary `/tmp/ursa.dump`, `/tmp/ursa.json`, and test database (`dropdb ursa_restore`) after verifying.

## 8. Updating and rolling back

- **Updating:** build and deploy the new image from `platform/Dockerfile`. Migrations run automatically before the server starts. Back up the database before deploying a release that changes the schema.
- **Rolling back:** redeploy the previous container image tag or commit. If the newer release applied an irreversible schema or data migration, restore the PostgreSQL backup taken before the upgrade.

## 9. Verification

After starting or updating the deployment:

1. `https://<your-domain>/healthz` returns `ok`.
2. `https://<your-domain>/login` opens and accepts `URSA_PASSWORD`.
3. If agent connections are configured, Settings → "Agents" displays `https://<your-domain>/mcp`.

## Verifying the image without local Docker

The container image is built and verified on every CI run (`Docker image` step in `.github/workflows/platform-ci.yml`): build, migrations, `/healthz`, redirect on `/`, and the `healthy` container status. To verify the production server locally without Docker:

```bash
cd platform
bun run build
bun run start
```

(`DATABASE_URL` and `URSA_PASSWORD` must be set in `.env` or the shell environment.)

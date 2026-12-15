# Deploying the New Version to Dokploy

This is task P6 ([#176](../../../issues/176)). Decision of 2026-12-09: there is no temporary address. The new version goes **directly to `ursa.sansart.me`**, and the prototype is first saved to the owner's computer and then **stopped (not deleted)**. Order and reasons: [tech-plan.md](tech-plan.md), section 6.

**Rolled out on 2026-12-10.** The Dokploy application is `ursa-new` (project "Ursa App"). The database `ursa`, owned by the login `ursa`, lives in `shared-infra` (internal address `sharedinfra-postgres-kb5mcx:5432`). The prototype application `Ursa` is stopped: its domain is removed and auto-deploy is off.

## Rollout order

Perform each step only after the previous one succeeded.

1. **Copy the prototype to the owner's computer** (done by the owner; agents never open real data):
   - In the prototype: Settings → "Download everything" (a Russian-language button), and save the file on the computer. It holds all sections, including photos.
   - Check that the file opens and contains records. Until this is done, do not stop the prototype.
   - The database file `ursa.sqlite` is **not** taken from the server (decision of 2026-12-10): the server only accepts SSH keys, and the database stays in the `ursa-data` volume anyway.
2. **Postgres in `shared-infra`:** a login `ursa` and a database. The login needs the right to **create schemas in its own database**: the first migration runs `create schema if not exists ursa`, and Postgres checks that right even when the schema exists (verified on a test database: without it the migration fails with `permission denied for database`). Example for a shared database:

   ```sql
   create role ursa login password '<a long password — store it in Dokploy secrets>';
   grant connect, create on database <database> to ursa;
   ```

   The migration creates the `ursa` schema and becomes its owner. A simpler variant is a separate database: `create database ursa owner ursa;`.
3. **Stop the prototype** in Dokploy (the application that builds `main`):
   - turn off auto-deploy (otherwise a push to `main` could start it again);
   - remove the domain `ursa.sansart.me` from it;
   - stop the application. **Do not delete** the application or the `ursa-data` volume.
4. **Create the new application** (table below), set the domain to `ursa.sansart.me` (Dokploy issues HTTPS), and start a build.
5. **Verify** (next sections); then the owner checks on a phone (#203). Signing in again is required: the cookie name is the same (`ursa_session`), but the prototype's sessions do not exist in the new database.

**Rollback:** remove the domain from the new application, give it back to the prototype and start the prototype application. The volume is in place and data is intact. Deleting the prototype application and its volume requires a separate approval from the owner and not earlier than a week after the replacement.

The DNS record for `ursa.sansart.me` already points to the server and needs no change.

## Application in Dokploy

| Setting | Value |
| --- | --- |
| Repository and branch | `UrsaVolans/Ursa-app`, `main` |
| Build type | Dockerfile |
| Build path | `/platform` |
| Docker file | `Dockerfile` |
| Docker context path | **empty**, so that the Dockerfile's folder is used. A dot would mean the repository root |
| Watch paths (if the setting exists) | `platform/**`, so that the application is not rebuilt because of the prototype or documents |
| Domain | `ursa.sansart.me` (after the prototype is stopped, step 3) |
| Port | `3000` |
| Health check | `/healthz` (the image already has a `HEALTHCHECK`) |

**Environment variables** (only in Dokploy secrets, never in the repository). Use the Environment tab, the top field **Environment Settings**, not Build-time Secrets: a running server cannot see those.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Database address for the login `ursa` (inside the Dokploy network; the port is not opened externally) |
| `URSA_PASSWORD` | Sign-in password, the same as the prototype's (at least 10 characters) |
| `URSA_GITHUB_TOKEN` | Token for the "Idea or bug" button (permission for Issues only). If empty, the button reports that sending is not configured yet |
| `URSA_AUTH_SECRET` | A random string of at least 32 characters, needed for connecting agents ([mcp.md](mcp.md)). If empty, the application works but agents cannot be connected |

Migrations are applied automatically on every container start (`prod/migrate.ts`), then the server starts (`prod/server.ts`). If the database is unreachable, the container fails and the reason is visible in the logs.

## Verification after rollout

1. `https://<address>/healthz` answers `ok`.
2. `https://<address>/login` opens; sign in with the password from the secrets.
3. After sign-in, the first run with an empty database appears (no spheres yet).
4. Then the owner checks on a phone at `ursa.sansart.me` (#203).

## How the image is verified without Docker on the Mac

Docker is not installed on the author's Mac (local work runs without it). The image is built and checked in CI (the `Docker image` step of `platform-ci`): build, migrations, `/healthz` and the `healthy` state. The production server can be checked on a Mac without Docker: `bun run build`, then `bun run start` (`DATABASE_URL` and `URSA_PASSWORD` are required).

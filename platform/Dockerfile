# Ursa App (platform): TanStack Start on Bun.
# Builds from platform/ (build path: `platform`, Dockerfile: `Dockerfile`).
# Secrets (DATABASE_URL, URSA_PASSWORD, URSA_GITHUB_TOKEN, URSA_AUTH_SECRET) stay out of the image (runtime env only).
#
# Bun version source of truth: .bun-version. Dockerfile cannot read that file directly
# (the deployment platform may pass no --build-arg), so ARG default must stay in sync; CI fails on mismatch.

ARG BUN_VERSION=1.4.5
FROM oven/bun:${BUN_VERSION}-alpine AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

ARG BUN_VERSION=1.4.5
FROM oven/bun:${BUN_VERSION}-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY --from=build /app/dist ./dist
COPY drizzle ./drizzle
COPY prod ./prod
# pg_dump for encrypted backups (prod/backup.ts); major version must be >= the PostgreSQL server's.
RUN apk add --no-cache postgresql18-client
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
# Run migrations before server start: if DB is unreachable, the container fails loudly in logs.
CMD ["sh", "-c", "bun prod/migrate.ts && exec bun prod/server.ts"]

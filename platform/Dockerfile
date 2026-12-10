# Ursa App (новая версия): TanStack Start на Bun. Корневой Dockerfile — прототипа, его не трогаем.
# Сборка идёт из папки platform/ (Dokploy: путь сборки `platform`, Dockerfile — `Dockerfile`).
# Секреты (DATABASE_URL, URSA_PASSWORD, URSA_GITHUB_TOKEN, URSA_AUTH_SECRET) в образ не попадают: только в настройках Dokploy.

FROM oven/bun:1.4.5-alpine AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM oven/bun:1.4.5-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY --from=build /app/dist ./dist
COPY drizzle ./drizzle
COPY prod ./prod
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
# Сначала миграции, потом сервер: если база недоступна, контейнер падает и это видно в логах Dokploy.
CMD ["sh", "-c", "bun prod/migrate.ts && exec bun prod/server.ts"]

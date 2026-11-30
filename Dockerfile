# Ursa App — сервер. Без npm-зависимостей: только Node.
FROM node:24-alpine
WORKDIR /srv/ursa
COPY server/ ./server/
COPY app/ ./app/
# Папка данных принадлежит пользователю node; том Dokploy монтируется сюда.
RUN mkdir -p /data && chown node:node /data
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data
USER node
EXPOSE 3000
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
CMD ["node", "server/server.js"]

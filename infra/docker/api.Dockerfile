# Image de production de l'API (Fastify). Construite depuis la racine du dépôt :
#   docker build -f infra/docker/api.Dockerfile -t speakloop-api .
# Cible « migrate » : même source, avec la CLI Prisma, pour appliquer les migrations avant un déploiement.
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @speakloop/api build
# Dépendances de production seules (les paquets @speakloop/* sont déjà dans le bundle).
RUN pnpm --filter @speakloop/api deploy --prod --legacy --ignore-scripts /out \
  && cp -r apps/api/dist /out/dist \
  # La CLI Prisma (dépendance « peer » de @prisma/client) ne sert qu'aux migrations : ≈ 300 Mo en moins.
  && cd /out/node_modules/.pnpm \
  && rm -rf prisma@* @prisma+studio-core* @prisma+dev@* @electric-sql+* typescript@* effect@*

FROM build AS migrate
CMD ["pnpm", "--filter", "@speakloop/db", "migrate:deploy"]

FROM node:22-alpine AS runtime
ENV NODE_ENV=production API_PORT=4000
WORKDIR /app
COPY --from=build --chown=node:node /out/package.json ./
COPY --from=build --chown=node:node /out/node_modules ./node_modules
COPY --from=build --chown=node:node /out/dist ./dist
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:4000/health || exit 1
CMD ["node", "dist/server.js"]

# syntax=docker/dockerfile:1
# Imagen de la API. Se construye desde la raíz del monorepo:
#   docker build -f apps/api/Dockerfile .
ARG NODE_IMAGE=node:22-bookworm-slim

# ── Dependencias y compilación ───────────────────────────────
FROM ${NODE_IMAGE} AS build
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/contracts/package.json packages/contracts/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter api... --filter @qfb/contracts
COPY packages/contracts packages/contracts
COPY apps/api apps/api
RUN pnpm --filter @qfb/contracts build \
 && pnpm --filter api build \
 # Carpeta autónoma de la API con solo dependencias de producción (incluye @qfb/contracts).
 && pnpm --filter api deploy --prod --legacy /out

# ── Imagen final ─────────────────────────────────────────────
FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production \
    HTTP_HOST=0.0.0.0 \
    HTTP_PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /out/package.json ./
COPY --from=build --chown=node:node /out/node_modules ./node_modules
COPY --from=build --chown=node:node /repo/apps/api/dist ./dist
COPY --from=build --chown=node:node /repo/apps/api/drizzle ./drizzle
# Sin privilegios de root dentro del contenedor.
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health/live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# exec form: Node recibe SIGTERM directo y cierra limpio (enableShutdownHooks).
CMD ["node", "dist/main.js"]

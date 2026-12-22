# syntax=docker/dockerfile:1
# Imagen de la web. Se construye desde la raíz del monorepo:
#   docker build -f apps/web/Dockerfile .
FROM node:22-bookworm-slim AS build
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/contracts/package.json packages/contracts/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter web... --filter @qfb/contracts
COPY packages/contracts packages/contracts
COPY apps/web apps/web
RUN pnpm --filter @qfb/contracts build && pnpm --filter web exec ng build --configuration production

FROM nginx:1.30-alpine AS runtime
COPY apps/web/nginx.conf /etc/nginx/nginx.conf
COPY apps/web/proxy-api.conf /etc/nginx/proxy-api.conf
COPY --from=build /repo/apps/web/dist/web/browser /usr/share/nginx/html
# nginx corre sin root: escribe solo en /tmp (montado como tmpfs en compose).
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --retries=5 CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1

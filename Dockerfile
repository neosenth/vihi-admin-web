# Debian bookworm-slim, matching every other service image in the platform.
# admin-web emits static assets so it has no libc dependency of its own, but a
# single base family across repos means one set of build assumptions to reason
# about (and the packed image copies from all of them).
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.29
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
# curl, not wget: the Alpine image had wget via busybox, the Debian one ships
# curl instead. Left as wget this healthcheck fails silently forever.
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 CMD curl -fsS http://127.0.0.1:8080/healthz || exit 1


# syntax=docker/dockerfile:1

# ---------- Stage 1: build the React app ----------
FROM node:24-alpine AS build
WORKDIR /build
# Package files first: if only src changes, Docker reuses the installed packages
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# VITE_API_URL stays empty: the browser calls /api on the same site and nginx forwards it
# "false" hides the demo accounts on the login page (set in docker-compose.yml)
ARG VITE_SHOW_DEMO_ACCOUNTS=true
RUN npm run build

# ---------- Stage 2: serve the files with nginx (this image already runs as non-root) ----------
FROM nginxinc/nginx-unprivileged:1.29-alpine
# Lets nginx find the Docker DNS server, used by "resolver" in the config
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
ENV GATEWAY_URL=http://api-gateway:8080
# Only fill in these variables, so nginx's own $variables are left alone
ENV NGINX_ENVSUBST_FILTER="^(GATEWAY_URL|NGINX_LOCAL_RESOLVERS)$"

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY nginx/swagger.conf /etc/nginx/swagger.conf
COPY --from=build /build/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1

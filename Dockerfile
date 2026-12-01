# CalTrack on Fly.io (also works with any Docker host).
# node:sqlite is built into Node (>= 22.13), so no native modules to compile.

FROM node:24-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# The build never opens the database (the volume isn't attached at build time)
RUN npm run build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    DB_PATH=/data/caltrack.db
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/.next ./.next
COPY next.config.mjs ./
EXPOSE 3000
# The database lives on the Fly volume mounted at /data (see fly.toml)
CMD ["npx", "next", "start", "-H", "0.0.0.0", "-p", "3000"]

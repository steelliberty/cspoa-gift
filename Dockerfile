# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS deps
WORKDIR /app
# better-sqlite3 compiles a native module; the slim image has no toolchain.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Server modules open the SQLite file at import time. The runtime uses the
# mounted volume; the build only needs a throwaway path with the schema applied.
ENV DATABASE_URL=/tmp/build.db
RUN node_modules/.bin/tsx src/db/migrate.ts
RUN npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3888

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/src/db ./src/db
COPY --from=builder /app/src/lib ./src/lib

RUN mkdir -p /app/data
RUN groupadd --gid 1001 cspoa \
  && useradd --uid 1001 --gid 1001 --no-create-home --shell /usr/sbin/nologin cspoa \
  && chown -R cspoa:cspoa /app
USER cspoa

EXPOSE 3888

# Apply migrations and seed idempotent defaults on every start, then serve.
CMD ["sh", "-c", "node_modules/.bin/tsx src/db/migrate.ts && node_modules/.bin/tsx src/db/seed.ts && node_modules/.bin/next start -p 3888"]

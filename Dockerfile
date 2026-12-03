# syntax=docker/dockerfile:1

# Two images from one build:
# - runner (the default): the app alone, from Next.js' standalone output.
# - tools: the full source with every dependency, for one-off commands on the
#   server: migrations (npx prisma migrate deploy), the seed, the Snipe-IT
#   migration and the report scripts.
# No settings or secrets go into either image; they come from the environment
# when a container starts (see .env.example).

ARG NODE_VERSION=26

# ─── Dependencies ────────────────────────────────────────────────────────────
# Only what npm ci and its postinstall read (the Prisma client and the QR
# reader's .wasm), so this layer is rebuilt only when they change.
FROM node:${NODE_VERSION}-slim AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
COPY scripts/copy-zxing-wasm.mjs ./scripts/
RUN npm ci

# ─── Source ──────────────────────────────────────────────────────────────────
FROM deps AS tools
COPY . .

# ─── Build ───────────────────────────────────────────────────────────────────
FROM tools AS builder
RUN npm run build

# ─── App ─────────────────────────────────────────────────────────────────────
FROM node:${NODE_VERSION}-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# The standalone server, plus the files it serves itself (it leaves them
# out, expecting a CDN). Owned by the image's unprivileged node user, which
# runs the app; .next must be writable for the server's cache.
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
USER node

EXPOSE 3000
# The app and its database (app/api/health).
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]

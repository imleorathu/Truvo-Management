# syntax=docker/dockerfile:1.7
# TRUVO Backend API — ARM64-compatible production container (Oracle Ampere A1 VM)
# Uses node-oracledb Thin mode (no Oracle Instant Client required).

FROM node:22-slim AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-slim AS runner
WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3001

RUN groupadd --system --gid 1001 truvo \
 && useradd --system --uid 1001 --gid truvo --home /app --shell /usr/sbin/nologin truvo \
 && mkdir -p /run/secrets/oracle-wallet /app/logs \
 && chown -R truvo:truvo /app

COPY --from=builder --chown=truvo:truvo /app/package.json ./
COPY --from=builder --chown=truvo:truvo /app/node_modules ./node_modules
COPY --from=builder --chown=truvo:truvo /app/dist ./dist

USER truvo
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/api/v1/health/live').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/server.js"]

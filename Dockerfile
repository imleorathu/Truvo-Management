# syntax=docker/dockerfile:1.7

# ==============================================================================
# Stage 0: Shared minimal Alpine base (Node.js 22 LTS)
# ==============================================================================
FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app

# ==============================================================================
# Stage 1: Reproducible dependency installation (respects package-lock.json)
# ==============================================================================
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ==============================================================================
# Stage 2: Production builder (standalone Next.js output isolated to Docker)
# ==============================================================================
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Public browser-safe build arguments ONLY.
# NEVER pass SUPABASE_SECRET_KEY or OPENAI_API_KEY as Docker build args.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000

ENV NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL}
ENV NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY}
ENV NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}
ENV DOCKER_BUILD=true
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# ==============================================================================
# Stage 3: Minimal non-root production runtime image
# ==============================================================================
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 --ingroup nodejs nextjs

# Copy static assets & standalone Next.js server output only
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Copy lightweight container scripts
COPY --chown=nextjs:nodejs docker/scripts/docker-entrypoint.sh /app/docker/scripts/docker-entrypoint.sh
COPY --chown=nextjs:nodejs docker/scripts/healthcheck.js /app/docker/scripts/healthcheck.js
RUN chmod +x /app/docker/scripts/docker-entrypoint.sh

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "/app/docker/scripts/healthcheck.js"]

ENTRYPOINT ["/app/docker/scripts/docker-entrypoint.sh"]
CMD ["node", "server.js"]

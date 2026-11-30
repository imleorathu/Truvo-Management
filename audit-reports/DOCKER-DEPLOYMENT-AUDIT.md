# Docker & Cloudflare Deployment Audit

## Docker Configuration
- **Production `Dockerfile`:** Verified 3-stage `node:22-alpine` build (`deps -> builder -> runner`), reproducible `npm ci`, non-root `nextjs:nodejs` (UID/GID 1001), `DOCKER_BUILD=true` standalone output, zero secrets in build args, `healthcheck.js` targeting `GET /api/health`.
- **Production `docker-compose.yml`:** Verified `cap_drop: [ALL]`, `no-new-privileges:true`, `init: true`, `unless-stopped`, rotated `json-file` logs, external Supabase backend (no duplicate DB).
- **Validation:** `docker compose config` passed for both `docker-compose.yml` and `docker-compose.dev.yml`; standalone server runtime and `healthcheck.js` verified locally. **Not Performed:** Live `docker compose build` / container run (local Docker daemon is stopped).

## Cloudflare Workers Compatibility
- `wrangler.jsonc`, `open-next.config.ts`, and `cf:*` scripts preserved untouched; `next.config.ts` gates `output: "standalone"` behind `DOCKER_BUILD === "true"`.

# TRUVO Workspace – Docker Operations Guide

This directory contains the container runtime scripts and operational documentation for running TRUVO Workspace with Docker and Docker Compose alongside external Supabase PostgreSQL / Auth / Storage.

## 1. Docker Architecture

- **Production (`Dockerfile` + `docker-compose.yml`)**:
  - Multi-stage build using `node:22-alpine`:
    1. `deps` — reproducible `npm ci` against `package-lock.json`.
    2. `builder` — builds Next.js with `DOCKER_BUILD=true` to emit minimal `.next/standalone` output (without modifying default Cloudflare builds).
    3. `runner` — minimal `node:22-alpine` image executing as non-root `nextjs:nodejs` (UID/GID `1001`) with `cap_drop: ALL`, `no-new-privileges:true`, `init: true`, and `node server.js`.
- **Development (`Dockerfile.dev` + `docker-compose.dev.yml`)**:
  - Bind-mounts project source (`./:/app`) with hot reload (`WATCHPACK_POLLING=true`) while isolating container `node_modules` and `.next` cache in dedicated Docker volumes.
- **Database**: Uses your external Supabase project. No duplicate PostgreSQL container is provisioned.

## 2. Required Software

- Docker Engine `24+` (or Docker Desktop / OrbStack / Colima)
- Docker Compose v2 (`docker compose version`)
- Existing Supabase project with migrations applied (`supabase/migrations/0001`–`0003`)

## 3. Environment Variable Configuration

Create a gitignored `.env.docker` file from the template:

```bash
cp .env.docker.example .env.docker
```

### Public Build-Time & Runtime Variables (`NEXT_PUBLIC_*`)

These values are embedded into the browser bundle during `docker compose build` and must be passed as build args (via `.env.docker` with `--env-file .env.docker` or exported in your shell):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_APP_URL`

Database access security is enforced by PostgreSQL Row Level Security (RLS) inside Supabase, never by hiding publishable keys.

### Private Runtime-Only Secrets

These values are **never** passed as Docker build arguments and **never** prefixed with `NEXT_PUBLIC_`. They are injected at container runtime via `env_file` (`.env.docker`) or your orchestrator's secret store:

- `SUPABASE_SECRET_KEY` (optional, server-only admin operations)
- `OPENAI_API_KEY` (optional, AI assistant)
- `OPENAI_MODEL` (defaults to `gpt-4.1-mini`)

## 4. Development Setup (Hot Reload)

Ensure `.env.local` (or `.env.docker`) exists with your Supabase keys, then start the dev container:

```bash
docker compose -f docker-compose.dev.yml up --build
```

Open `http://localhost:3000`. Edits to TypeScript, React components, Tailwind CSS, and modules reload automatically without rebuilding the image.

Stop development:

```bash
docker compose -f docker-compose.dev.yml down
```

If you add or upgrade npm packages in `package.json`, rebuild the dev image and refresh the `node_modules` volume:

```bash
docker compose -f docker-compose.dev.yml down -v
docker compose -f docker-compose.dev.yml up --build
```

## 5. Production Setup

1. Populate `.env.docker` from `.env.docker.example`.
2. Build the production image (passing `.env.docker` so `NEXT_PUBLIC_*` build args are resolved):

```bash
docker compose --env-file .env.docker build
```

*(If `NEXT_PUBLIC_*` variables are already exported in your shell or placed in `.env`, plain `docker compose build` works directly.)*

## 6. Running Production Containers

Start in detached mode:

```bash
docker compose --env-file .env.docker up -d
```

## 7. Checking Container Status & Health

```bash
docker compose ps
```

Verify the lightweight health endpoint directly:

```bash
curl -s http://localhost:3000/api/health
```

Expected response (`200 OK`):

```json
{
  "status": "ok",
  "app": "truvo-workspace",
  "environment": "production",
  "timestamp": "2026-11-30T07:00:00.000Z"
}
```

The container runs `docker/scripts/healthcheck.js` every 30 seconds and stays in `starting` until `/api/health` returns HTTP `200` with `{"status":"ok"}`.

## 8. Viewing Logs

```bash
docker compose logs -f truvo-app
```

Container logs use the `json-file` driver capped at `10m` × `3` rotated files.

## 9. Stopping Containers

```bash
docker compose down
```

## 10. Updating & Rebuilding the Application

Pull the latest code and rebuild with minimal downtime:

```bash
git pull
docker compose --env-file .env.docker up -d --build
```

### Base Image Security Updates

Periodically pull the latest patched `node:22-alpine` base image and rebuild without cache:

```bash
docker compose --env-file .env.docker build --pull --no-cache
docker compose --env-file .env.docker up -d
```

## 11. Supabase Configuration & Migrations

- Both browser clients (`src/services/supabase/client.ts`) and server clients (`src/services/supabase/server.ts`, `src/services/supabase/middleware.ts`) connect directly to your external Supabase project.
- **Database migrations are NOT run automatically at container startup** to avoid race conditions across replicas or unintended schema changes.
- Run migrations explicitly before deploying code changes via Supabase CLI or SQL Editor:
  1. `supabase/migrations/0001_initial_schema.sql`
  2. `supabase/migrations/0002_truvo_agency_os.sql`
  3. `supabase/migrations/0003_attendance.sql`
  4. `supabase/migrations/0004_security_and_integrity_hardening.sql`
  5. `supabase/migrations/0005_fix_signup_and_invites.sql`
  6. `supabase/migrations/0006_idempotent_signup_bootstrap.sql`

## 12. Cloudflare Deployment Compatibility

Docker standalone mode is gated strictly behind `DOCKER_BUILD=true` in `next.config.ts`:

```ts
output: process.env.DOCKER_BUILD === "true" ? "standalone" : undefined
```

All Cloudflare Workers files (`wrangler.jsonc`, `open-next.config.ts`, `npm run cf:preview`, `npm run cf:deploy`) remain untouched and fully compatible.

## 13. Security Recommendations

- Never commit `.env`, `.env.local`, `.env.docker`, or `.env.production`.
- Never pass `SUPABASE_SECRET_KEY` or `OPENAI_API_KEY` via `--build-arg`.
- Keep the container running as non-root `nextjs` (`UID 1001`) with `cap_drop: ALL` and `no-new-privileges:true`.
- Place a TLS-terminating reverse proxy (Nginx, Caddy, Traefik, or Cloudflare Tunnel) in front of port `3000` in public production deployments and set `NEXT_PUBLIC_APP_URL` to your `https://` origin.

## 14. Troubleshooting

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| `Cannot connect to the Docker daemon` | Docker Desktop / OrbStack / Colima is not running | Start your Docker runtime and re-run the command |
| Auth or Supabase calls fail in browser | `NEXT_PUBLIC_SUPABASE_*` missing at `docker compose build` time | Run `docker compose --env-file .env.docker build --no-cache` |
| Healthcheck stays `unhealthy` | Port mismatch or crash on startup | Inspect `docker compose logs truvo-app` and verify `PORT=3000` |
| Dev container doesn't see file edits | File watcher events not forwarded on macOS/Windows | Confirm `WATCHPACK_POLLING=true` is set in `docker-compose.dev.yml` |

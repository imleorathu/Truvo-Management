# TRUVO Production Operations Runbook

## 1. Health & Readiness Endpoints
- `GET https://api.example.com/api/v1/health/live` — Process liveness (`200 OK`).
- `GET https://api.example.com/api/v1/health/ready` — Oracle Autonomous DB pool connectivity (`SELECT 1 FROM DUAL`, open/in-use connections, latency). Returns `503` if Oracle is unreachable.
- `GET https://api.example.com/api/v1/health/version` — Deployed backend version and Node runtime.

## 2. Always Free Capacity Guardrails
- **Oracle Autonomous DB:** Hard limit of **20 simultaneous sessions** and **20 GB storage**. Backend pool is capped at `ORACLE_POOL_MAX=5` (leaving headroom for migrations and backup exports).
- **Ampere A1 VM:** 2 OCPUs / 12 GB RAM. Docker Compose caps `truvo-api` at `1.5` CPU / `2G` RAM and `caddy` at `0.5` CPU / `512M` RAM.

## 3. Logs & Diagnostics
```bash
# Live structured Pino JSON logs (secrets automatically redacted)
docker compose -f /opt/truvo/app/infrastructure/docker/docker-compose.backend.yml logs -f truvo-api

# Caddy TLS & reverse proxy logs
docker compose -f /opt/truvo/app/infrastructure/docker/docker-compose.backend.yml logs -f caddy
```

## 4. Incident Rollback
- **Backend:** Re-run `deploy-backend.sh` with the previous immutable image tag from `/opt/truvo/.last_good_image`.
- **Frontend:** Instant rollback to the previous deployment in the Vercel Dashboard.

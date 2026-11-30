# TRUVO Docker & Caddy Production Deployment

## 1. Two Deployment Topologies Supported
- **Production Split Stack (Vercel + Oracle VM):** Uses `backend/Dockerfile` (`linux/arm64`) and `infrastructure/docker/docker-compose.backend.yml` (`truvo-api` + `caddy`).
- **Local / Monolith Next.js Container:** Existing root `Dockerfile` and `docker-compose.yml` remain intact for local full-stack Docker runs.

## 2. Starting the Oracle VM Backend Stack
On the Oracle Ampere A1 VM:
```bash
export TRUVO_BACKEND_IMAGE="ghcr.io/<OWNER>/truvo-agency-os-backend:latest"
export API_DOMAIN="api.example.com"
export ACME_EMAIL="ops@example.com"
export TRUVO_BACKEND_ENV_FILE="/opt/truvo/secrets/backend.env"
export ORACLE_WALLET_HOST_DIR="/opt/truvo/secrets/oracle-wallet"

docker compose -f infrastructure/docker/docker-compose.backend.yml up -d
```

## 3. Container Hardening Controls
- Non-root `truvo` user (`UID 1001`) inside `backend/Dockerfile`.
- Read-only root filesystem (`read_only: true`) with bounded `/tmp` tmpfs.
- Read-only Oracle wallet bind mount (`/run/secrets/oracle-wallet:ro`).
- `no-new-privileges:true`, memory/CPU limits (`2G` / `1.5` CPU for API, `512M` / `0.5` CPU for Caddy), JSON log rotation (`10m` × `5`).
- Only Caddy exposes ports `80` and `443`; `truvo-api` is reachable only on `truvo_internal`.

## 4. Automated Deployment & Rollback
Use `infrastructure/scripts/deploy-backend.sh` (invoked by `.github/workflows/backend-deploy.yml`). It pulls the immutable `sha-<commit>` image, restarts Compose, verifies `/api/v1/health/live`, and automatically rolls back to `/opt/truvo/.last_good_image` on failure.

#!/usr/bin/env bash
set -euo pipefail

# Atomic backend deployment + health verification + automatic rollback on failure
# Expected environment variables:
#   TRUVO_BACKEND_IMAGE  — immutable GHCR image tag to deploy (e.g. ghcr.io/org/truvo-backend:sha-abc123)
#   API_DOMAIN           — public API hostname (e.g. api.example.com)

COMPOSE_FILE="${COMPOSE_FILE:-/opt/truvo/app/infrastructure/docker/docker-compose.backend.yml}"
STATE_FILE="/opt/truvo/.last_good_image"
export TRUVO_BACKEND_ENV_FILE="${TRUVO_BACKEND_ENV_FILE:-/opt/truvo/secrets/backend.env}"
export ORACLE_WALLET_HOST_DIR="${ORACLE_WALLET_HOST_DIR:-/opt/truvo/secrets/oracle-wallet}"

if [[ -z "${TRUVO_BACKEND_IMAGE:-}" ]]; then
  echo "TRUVO_BACKEND_IMAGE is required" >&2
  exit 1
fi

PREVIOUS_IMAGE=""
if [[ -f "${STATE_FILE}" ]]; then
  PREVIOUS_IMAGE="$(cat "${STATE_FILE}")"
fi

echo "Pulling ${TRUVO_BACKEND_IMAGE}..."
docker pull "${TRUVO_BACKEND_IMAGE}"

echo "Starting updated stack..."
docker compose -f "${COMPOSE_FILE}" up -d --remove-orphans

echo "Waiting for truvo-api liveness healthcheck..."
HEALTHY=0
for attempt in $(seq 1 15); do
  if docker exec truvo-api node -e "fetch('http://127.0.0.1:3001/api/v1/health/live').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"; then
    HEALTHY=1
    break
  fi
  sleep 2
done

if [[ "${HEALTHY}" -ne 1 ]]; then
  echo "Deployment failed health check!" >&2
  if [[ -n "${PREVIOUS_IMAGE}" ]]; then
    echo "Rolling back to ${PREVIOUS_IMAGE}..." >&2
    export TRUVO_BACKEND_IMAGE="${PREVIOUS_IMAGE}"
    docker compose -f "${COMPOSE_FILE}" up -d --remove-orphans
  fi
  exit 1
fi

echo "${TRUVO_BACKEND_IMAGE}" > "${STATE_FILE}"
echo "Deployment verified healthy: ${TRUVO_BACKEND_IMAGE}"

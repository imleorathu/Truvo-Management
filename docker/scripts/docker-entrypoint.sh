#!/bin/sh
set -eu

log() {
  printf '%s [truvo-app] %s\n' "$(date -u +"%Y-%m-%dT%H:%M:%SZ")" "$1"
}

if [ -z "${NEXT_PUBLIC_SUPABASE_URL:-}" ] || [ -z "${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:-}" ]; then
  log "WARNING: NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set at runtime."
fi

log "Starting TRUVO Workspace (NODE_ENV=${NODE_ENV:-production}, PORT=${PORT:-3000}, HOSTNAME=${HOSTNAME:-0.0.0.0})"

exec "$@"

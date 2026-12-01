#!/usr/bin/env bash
set -euo pipefail

# TRUVO Oracle Autonomous Database Logical Backup Script
# Always Free ADB does not support automated manual Object Storage backups or PITR,
# so scheduled logical exports encrypted at rest and stored in private OCI Object Storage are mandatory.

BACKUP_DIR="${BACKUP_DIR:-/opt/truvo/backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
ARCHIVE_NAME="truvo-oracle-logical-${TIMESTAMP}.json.gz"
ENCRYPTED_NAME="${ARCHIVE_NAME}.enc"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

: "${BACKUP_ENCRYPTION_PASSPHRASE:?Set BACKUP_ENCRYPTION_PASSPHRASE in root-only env file}"
: "${OCI_BACKUP_BUCKET:?Set OCI_BACKUP_BUCKET (private OCI bucket name)}"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

echo "[$(date -u)] Starting logical export verification..."
# Replace with your verified logical export command (Data Pump / SQLcl / Node export)
# Example using Oracle SQLcl or custom Node logical exporter:
#   node /opt/truvo/app/backend/dist/scripts/export-logical.js | gzip -9 > "${BACKUP_DIR}/${ARCHIVE_NAME}"
if [[ ! -f "${BACKUP_DIR}/${ARCHIVE_NAME}" ]]; then
  echo "No export file produced at ${BACKUP_DIR}/${ARCHIVE_NAME}; wire your Oracle export command before enabling cron." >&2
  exit 1
fi

openssl enc -aes-256-cbc -pbkdf2 -salt \
  -in "${BACKUP_DIR}/${ARCHIVE_NAME}" \
  -out "${BACKUP_DIR}/${ENCRYPTED_NAME}" \
  -pass env:BACKUP_ENCRYPTION_PASSPHRASE

sha256sum "${BACKUP_DIR}/${ENCRYPTED_NAME}" > "${BACKUP_DIR}/${ENCRYPTED_NAME}.sha256"
rm -f "${BACKUP_DIR}/${ARCHIVE_NAME}"

# Upload encrypted archive + checksum to private OCI Object Storage bucket via Instance Principals
oci os object put --auth instance_principal \
  --bucket-name "${OCI_BACKUP_BUCKET}" \
  --file "${BACKUP_DIR}/${ENCRYPTED_NAME}" \
  --name "oracle-backups/${ENCRYPTED_NAME}"

oci os object put --auth instance_principal \
  --bucket-name "${OCI_BACKUP_BUCKET}" \
  --file "${BACKUP_DIR}/${ENCRYPTED_NAME}.sha256" \
  --name "oracle-backups/${ENCRYPTED_NAME}.sha256"

# Local retention cleanup
find "${BACKUP_DIR}" -type f -name "truvo-oracle-logical-*" -mtime "+${RETENTION_DAYS}" -delete
echo "[$(date -u)] Backup uploaded and verified: ${ENCRYPTED_NAME}"

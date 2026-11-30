# TRUVO Backup & Disaster Recovery

## 1. Oracle Always Free Backup Constraints
Oracle Always Free Autonomous Database does **not** support manual Object Storage backups or point-in-time recovery (PITR). Therefore, TRUVO enforces scheduled, encrypted logical exports stored in a private OCI Object Storage bucket (`truvo-backups`).

## 2. Automated Encrypted Backups
1. Configure a root-only environment file `/opt/truvo/secrets/backup.env` (`chmod 600`) containing `BACKUP_ENCRYPTION_PASSPHRASE` and `OCI_BACKUP_BUCKET=truvo-backups`.
2. Wire your verified logical export command inside `infrastructure/scripts/backup-oracle.sh`.
3. Schedule nightly execution via root cron (`02:30 UTC`):
   ```cron
   30 2 * * * set -a && . /opt/truvo/secrets/backup.env && set +a && /opt/truvo/app/infrastructure/scripts/backup-oracle.sh >> /var/log/truvo-backup.log 2>&1
   ```
4. Each backup is AES-256-CBC PBKDF2 encrypted, SHA-256 checksummed, uploaded via VM Instance Principals, and pruned locally after `14` days.

## 3. Restore Drill (Run Quarterly)
1. Download the `.enc` archive and `.sha256` file from `truvo-backups` and verify `sha256sum -c`.
2. Decrypt into an isolated staging directory:
   ```bash
   openssl enc -d -aes-256-cbc -pbkdf2 -in backup.json.gz.enc -out backup.json.gz -pass env:BACKUP_ENCRYPTION_PASSPHRASE
   ```
3. Load into a staging Oracle schema and validate row counts and `/api/v1/health/ready`.

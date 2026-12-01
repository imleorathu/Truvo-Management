# TRUVO Database Migration Guide (Supabase PostgreSQL → Oracle Autonomous DB)

See [schema-audit.md](file:///Users/rathu/Projects/Project%20Management%20Tool/truvo-agency-os/infrastructure/oracle/schema-audit.md) and [migration-plan.md](file:///Users/rathu/Projects/Project%20Management%20Tool/truvo-agency-os/infrastructure/oracle/migration-plan.md) for the complete technical mapping.

## 1. Apply Oracle Schema Migrations
Ensure `ORACLE_USER`, `ORACLE_PASSWORD`, `ORACLE_CONNECT_STRING`, `ORACLE_WALLET_DIR`, and `ORACLE_WALLET_PASSWORD` are set in your environment (pointing to a least-privilege `TRUVO_APP` user, not `ADMIN`):
```bash
cd backend
npm ci
npm run migrate
```
The runner executes `infrastructure/oracle/migrations/0001` through `0004` in order and records SHA-256 checksums in `schema_migrations`.

## 2. Current Migration Status (Honest Cutover Boundary)
- **Ready & Built:** Oracle DDL migrations (`42` tables + `29` indexes), Fastify `/api/v1/*` backend API, `node-oracledb` Thin-mode pool, OCI Object Storage adapter, and centralized frontend client (`src/services/api/*`).
- **Still Active on Supabase Until Cutover:** Existing frontend pages and server actions (`src/lib/actions.ts`, `src/modules/*`) continue reading/writing Supabase so zero live functionality is broken before the Oracle Autonomous DB (`TRUVOPRD`) is provisioned, populated via ETL, and verified in staging.

## 3. Verification Checklist Before Cutover
- [ ] Row counts match across all 39 business tables.
- [ ] Financial & time aggregates (`invoices`, `expenses`, `time_entries`) match to 2 decimal places.
- [ ] Cross-organization API authorization tests return `403`/`404`.
- [ ] All `truvo-files` objects copied to private OCI bucket `truvo-assets` with matching SHA-256 checksums.
- [ ] Password-reset transition email tested for migrated users (`must_reset_password = 1`).

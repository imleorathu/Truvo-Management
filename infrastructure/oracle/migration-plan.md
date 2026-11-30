# TRUVO Supabase → Oracle Autonomous Database Migration Plan

## 1. Migration Strategy: Staged Dual-Run Cutover

Because the live TRUVO application currently runs on Supabase (`60+` files, `250` table queries, `69` server actions), migration MUST happen in controlled, verifiable stages with zero data loss and an instant rollback path.

### Stage 0 — Pre-Migration Freeze & Backup
1. Confirm Oracle Autonomous AI Database (`TRUVOPRD`, Always Free Transaction Processing, `ap-singapore-1`) is provisioned with mTLS enabled.
2. Take a full logical backup of Supabase PostgreSQL (`pg_dump --format=custom --no-owner`) and verify checksum.
3. Never modify or truncate the live Supabase database during rehearsal or initial backend rollout.

### Stage 1 — Oracle Schema Provisioning
1. Create a least-privilege Oracle application user (`TRUVO_APP`) with `CREATE SESSION`, `CREATE TABLE`, `CREATE SEQUENCE`, `CREATE INDEX`, `CREATE VIEW`, and tablespace quota on `DATA` (never use `ADMIN` for application runtime).
2. Run the forward-only migration runner against an isolated staging schema first:
   ```bash
   cd backend
   npm run migrate
   ```
3. Verify `schema_migrations` records `0001` through `0004` cleanly.

### Stage 2 — Data Export, Transform & Load (ETL)
1. Export each PostgreSQL table to UTF-8 JSON/CSV in topological parent-before-child order:
   - Tier 1: `profiles`, `organizations`, `departments`
   - Tier 2: `memberships`, `clients`, `client_users`, `workspace_invites`
   - Tier 3: `projects`, `project_members`, `milestones`, `tasks`, `campaigns`
   - Tier 4: `attendance_records`, `leave_requests`, `time_entries`, `project_files`, `invoices`, `expenses`, `notifications`, `comments`, `activity_logs`, remaining child tables
2. Transform types:
   - PostgreSQL `boolean` (`t`/`f`) → Oracle `NUMBER(1)` (`1`/`0`)
   - PostgreSQL `text[]` → JSON array string (`["a","b"]`)
   - PostgreSQL `timestamptz` → ISO-8601 UTC timestamp
3. **Identity Transition (Auth):**
   - Supabase `auth.users` bcrypt hashes are NOT assumed portable without explicit verification.
   - Insert `auth_users` rows preserving each user's exact `id` (UUID) and `email`, set `must_reset_password = 1`, and trigger verified password-reset emails during cutover so every user establishes an Argon2id password hash on Oracle.

### Stage 3 — File Asset Migration (Supabase Storage → OCI Object Storage)
1. Copy every object from Supabase bucket `truvo-files` into private OCI Object Storage bucket `truvo-assets` under `organizations/{organization_id}/{category}/{uuid}-{sanitized_filename}`.
2. Compute SHA-256 checksum for each migrated object and update `project_files.storage_object_key` and `project_files.sha256_checksum`.

### Stage 4 — Post-Load Data Integrity Verification
Run parity checks comparing Supabase PostgreSQL vs. Oracle Autonomous DB:
1. **Row Counts:** Exact count match across all 39 tables.
2. **Referential Integrity:** Zero orphaned foreign keys (`projects.organization_id`, `tasks.project_id`, `time_entries.user_id`, `attendance_records.user_id`).
3. **Financial & Time Aggregates:** `SUM(invoices.total_amount)`, `SUM(expenses.amount)`, `SUM(time_entries.duration_minutes)` match to 2 decimal places.
4. **Tenant Isolation Test:** Automated API test confirming User A in Org 1 receives `403`/`404` when requesting Org 2 resources.

### Stage 5 — Frontend Cutover & Rollback Plan
1. Set `BACKEND_API_ORIGIN=https://api.example.com` in Vercel environment variables.
2. Route migrated frontend modules through `src/services/api/*` (`/api/v1/*` same-origin rewrite).
3. Monitor `/api/v1/health/ready`, error rates, and Oracle active session count (`< 15` of 20 Always Free limit) for 48 hours.
4. **Instant Rollback:** If a critical defect is discovered during cutover, revert Vercel deployment to the previous Supabase-connected build and keep Supabase active until 14 days of verified Oracle production stability.

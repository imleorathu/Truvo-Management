# TRUVO PostgreSQL → Oracle Autonomous Database Schema Audit

## 1. Executive Summary

The existing TRUVO database on Supabase (`supabase/migrations/0001`–`0006`) contains **39 PostgreSQL tables**, **160 Row Level Security (RLS) policies**, and **6 PostgreSQL trigger/RPC functions**. Because Oracle Autonomous AI Database (Transaction Processing) does not execute PostgreSQL DDL, `auth.users` schemas, or Supabase RLS policies directly, this audit maps every type, table, constraint, and authorization rule to its Oracle 23ai / 19c-compatible equivalent.

## 2. PostgreSQL → Oracle Data Type Mapping

| PostgreSQL Type | Oracle Equivalent | Notes |
| --- | --- | --- |
| `uuid` | `VARCHAR2(36)` | Lowercase canonical UUID string (`SYS_GUID()` or app-generated UUID v4) |
| `text` (short keys, enums, names) | `VARCHAR2(255)` / `VARCHAR2(1000)` | Indexed string columns use bounded `VARCHAR2` |
| `text` (unbounded descriptions, notes, HTML/Markdown) | `CLOB` | Avoids `VARCHAR2(4000)` truncation on long bodies |
| `boolean` | `NUMBER(1) DEFAULT 0 CHECK (col IN (0, 1))` | Compatible across Oracle 19c & 23ai and `node-oracledb` Thin mode |
| `integer` / `bigint` | `NUMBER(10)` / `NUMBER(19)` | Exact precision |
| `numeric(p, s)` / `double precision` | `NUMBER(p, s)` / `BINARY_DOUBLE` | Financial columns use `NUMBER(14, 2)` |
| `timestamptz` | `TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP` | Preserves UTC offsets |
| `date` | `DATE` | ISO date strings bound cleanly via `node-oracledb` |
| `jsonb` | `CLOB CHECK (col IS JSON)` | Validated JSON storage with native `JSON_VALUE` / `JSON_QUERY` support |
| `text[]` | `CLOB CHECK (col IS JSON)` | Stored as validated JSON string arrays |

## 3. Complete Table Inventory (39 Existing + 3 New Backend Auth Tables)

### New Backend Identity & Session Tables (Replacing `auth.users`)
1. `auth_users` — Primary identity store (`id`, `email`, `password_hash` Argon2id, `is_active`, `email_verified`, `failed_login_attempts`, `locked_until`, `created_at`, `updated_at`)
2. `user_sessions` — Hashed opaque session tokens (`id`, `user_id`, `token_hash` SHA-256, `csrf_token_hash`, `organization_id`, `ip_address`, `user_agent`, `expires_at`, `revoked_at`, `created_at`)
3. `password_reset_tokens` — Single-use hashed reset tokens (`id`, `user_id`, `token_hash`, `expires_at`, `used_at`, `created_at`)

### Core Tenant & Identity Tables (`0002_core_auth_and_tenants.sql`)
- `profiles` (1:1 with `auth_users.id`)
- `organizations`
- `departments`
- `memberships` (enforces `(organization_id, user_id)` uniqueness and role check)
- `clients`, `client_users`, `client_contacts`, `client_services`, `client_communications`
- `workspace_invites`

### Operations, Delivery, Finance & Governance Tables (`0003_operations_and_delivery.sql`)
- `projects`, `project_members`, `project_templates`, `milestones`
- `tasks`, `task_checklists`
- `campaigns`, `calendar_events`, `content_items`
- `creative_assets`, `creative_approvals`, `approval_revisions`
- `project_files` (extended with `storage_bucket`, `storage_object_key`, `sha256_checksum` for OCI Object Storage)
- `attendance_records`, `leave_requests`, `time_entries`
- `invoices`, `invoice_items`, `payments`, `expenses`
- `automations`, `automation_runs`
- `notifications`, `comments`, `activity_logs`
- `knowledge_articles`, `ai_conversations`, `integrations`, `client_requests`

## 4. Authorization Migration (Supabase RLS → Backend Enforcement)

All 160 PostgreSQL RLS policies are replaced by mandatory, defense-in-depth backend enforcement in `backend/src/middleware/` and `backend/src/repositories/`:

1. **Tenant Isolation:** Every business repository query requires `organization_id = :organizationId` derived strictly from the authenticated user's active membership in Oracle — never from client request bodies or query strings.
2. **Role Hierarchy Enforcement:** `owner`, `admin`, `manager`, `member`, `client` roles are verified via `requireRole(...)` middleware before invoking service methods.
3. **Client Portal Isolation:** Users with `client` role are restricted to `client_id IN (SELECT client_id FROM client_users WHERE user_id = :userId AND organization_id = :organizationId)` and `client_visible = 1`.
4. **Privilege Escalation Prevention:** Replaces `0004_security_and_integrity_hardening.sql` guard triggers by forbidding self-role escalation, cross-org membership tampering, and unverified invite acceptance inside transactional service methods.

## 5. Trigger & Function Mapping

| Supabase PostgreSQL Object | Oracle / Backend Replacement |
| --- | --- |
| `handle_new_user()` trigger on `auth.users` | Transactional `AuthService.signup()` inserting `auth_users`, `profiles`, default `organizations` / `memberships`, or redeeming `workspace_invites` |
| `peek_workspace_invite(token)` RPC | `GET /api/v1/auth/invite?token=...` backed by `InviteRepository.findPendingByToken()` |
| `0004` guard triggers (`guard_membership_role_change`, etc.) | Enforced in `AuthorizationMiddleware` + repository WHERE predicates + transactional `FOR UPDATE` checks |
| `updated_at` triggers | Explicit `updated_at = SYSTIMESTAMP` in all repository `UPDATE` statements |

# TRUVO User Synchronization & Repair Report

## 1. Exact Root Causes Found in Production DB (`ouiufshndewnfqydvayo`)
1. **PostgreSQL Trigger Race (`handle_new_user()`):** `POST /api/invitations/accept` marked `workspace_invites.accepted_at = now()` before calling `admin.auth.admin.createUser(...)` with `invited_via_owner_link: true`. When `handle_new_user()` fired, neither Case A (`invite_token`) nor Case B (pending invite) matched, so it fell through to Case C and created a separate standalone organization `"TRUVO Workspace"` (`ded7db1d-13e9-48df-b1bd-abeaf3c99f5f`) with `role = 'owner'` for `elakkiyan104@gmail.com`.
2. **Silent Schema Mismatch on `memberships` Insert:** `POST /api/invitations/accept` inserted `{ organization_id, user_id, role, department_id }` into `public.memberships`, which has no `department_id` column (only `department text`), and did not check the returned `error`. The membership insert into the Owner's `TRUVO` org (`cc867ca2-22c1-4a75-9e8f-f094d953b196`) silently failed.
3. **Schema Mismatch on `profiles` Email Lookups:** `public.profiles` has no `email` column (emails live in `auth.users`). Fixed `accept/route.ts`, `verify/route.ts`, and `invitations/route.ts` to resolve emails via server-side `admin.auth.admin.listUsers` and check all `profiles` / `memberships` errors explicitly.

## 2. Live Database Reconciliation Results (`0009_fix_invite_sync_and_repair.sql`)
- **Records Inspected:** `6` Auth accounts, `4` existing memberships, `7` workspace invitations.
- **Missing Membership Identified & Repaired:**
  - `elakkiyan104@gmail.com` (`1aa71a33-720e-49d0-aee6-7f328c5af4a3`) had an accepted invitation (`8edf0f72-b4ee-4bff-aac4-6649f650f897`) into `TRUVO` (`cc867ca2-22c1-4a75-9e8f-f094d953b196`) as `project_manager` (`accepted_at = 2026-11-30 14:04:19.284+00`) but zero membership row in `TRUVO`.
  - **Repaired:** Inserted membership `735b824a-f2a0-41a2-9266-49a7c889c332` (`organization_id = cc867ca2-22c1-4a75-9e8f-f094d953b196`, `role = project_manager`). Preserved the accidental org `ded7db1d-13e9-48df-b1bd-abeaf3c99f5f` without deletion because it contained 1 project record.
- **Duplicate Records Found:** `0`.
- **Unresolved / Intentionally Untouched Accounts:** `kapilanbaskaran2002@gmail.com` and `elakkiyanelakky@gmail.com` had no invitation rows in `workspace_invites` (standalone pre-change signups); per safety rules, they were NOT auto-attached to another organization. `vishwaleorathu@gmail.com` and `hirunihansika748@gmail.com` are soft-deleted/banned accounts and remained excluded.

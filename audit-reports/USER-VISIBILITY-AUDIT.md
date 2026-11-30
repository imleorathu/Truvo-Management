# TRUVO User Visibility, RLS & Invitation Synchronization Audit

- **Root Cause Summary:** See [USER-SYNCHRONIZATION-REPAIR.md](./USER-SYNCHRONIZATION-REPAIR.md).
- **Invitation Acceptance Hardening (`src/app/api/invitations/accept/route.ts`):**
  - Updated `handle_new_user()` (`0009_fix_invite_sync_and_repair.sql`) to return immediately after profile creation when `invited_via_owner_link = 'true'`.
  - Fixed `profiles` upsert and `memberships` insert to use exact schema columns with explicit error checking (never reports success if profile or membership sync fails).
  - Calls `revalidatePath("/users")`, `revalidatePath("/team")`, `revalidatePath("/settings")`, and `revalidatePath("/dashboard")` immediately upon acceptance.
- **RLS Verification (`pg_policies` on `memberships` & `profiles`):**
  - `memberships read org`: `user_id = auth.uid() OR is_internal_org_member(organization_id)` — Owners, Admins, and internal Team Members see all valid organization members; cross-org access is blocked.
  - `memberships manage admins`: `has_org_role(organization_id, ARRAY['owner', 'admin'])`.
  - `profiles read self or workspace`: workspace-scoped join on `memberships` — no cross-org profile leakage.
- **Team Directory Privacy (`src/app/(app)/team/page.tsx`):**
  - Enforced `requireInternalAccess(ctx)` (blocks `client` role).
  - Restricted `hourly_rate` visibility to `owner`, `admin`, and `finance_manager` only.

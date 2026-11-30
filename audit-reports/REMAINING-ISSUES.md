# Remaining Manual-Review & Deferred Issues

| ID | Severity | Category | Location | Verdict | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `BH-016` | **LOW** | Database / SECURITY DEFINER RPC Exposure | `public.has_org_role, public.is_client_user, public.is_internal_org_member, public.is_org_member` | `MANUAL_REVIEW` | DEFERRED_MANUAL |
| `BH-017` | **LOW** | Supabase Auth Configuration | `Supabase Auth Dashboard (project ouiufshndewnfqydvayo)` | `MANUAL_REVIEW` | DEFERRED_MANUAL |
| `BH-018` | **LOW** | Dependency Advisories | `package-lock.json (postcss, zod, next)` | `MANUAL_REVIEW` | DEFERRED_MANUAL |

## Detailed Action Plan

1. **`BH-016` (LOW — 4 `SECURITY DEFINER` RLS Helpers in `public`):**
   - *Reason Deferred:* `has_org_role`, `is_client_user`, `is_internal_org_member`, and `is_org_member` are referenced by 100+ live RLS policies and already safely scope to `auth.uid()` with `search_path = ''`. Moving them to a `private` schema requires dropping and recreating policies in a staging environment first.
2. **`BH-017` (LOW — Supabase Auth Leaked Password Protection):**
   - *Required Action:* Enable HaveIBeenPwned password checks in Supabase Dashboard -> Authentication -> Security.
3. **`BH-018` (LOW — `npm audit` Advisories on `postcss` / `zod`):**
   - *Reason Deferred:* Bug Hunter `dep-scan.cjs` confirmed **0 reachable CVEs** in current application code. Upgrade `next` and `zod` in a dedicated dependency maintenance pass after testing.
4. **Repository Git Initialization:**
   - *Observation:* `truvo-agency-os/` does not currently have its own `.git` directory (the parent `/Users/rathu` home directory has an uncommitted `.git`). Initialize a dedicated Git repository inside `truvo-agency-os/` when ready to commit.
5. **Unperformed Environment-Gated Tests:**
   - Start Docker Desktop and run `docker compose --env-file .env.docker up -d --build` to verify the full container image build.
   - Provision dedicated staging test accounts (Admin, Manager, Member, Client A, Client B) to automate Playwright E2E scenarios 1–10.

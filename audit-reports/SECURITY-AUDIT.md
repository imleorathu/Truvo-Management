# TRUVO Security Audit

- **Token Entropy & Storage:** 256-bit CSPRNG tokens (`crypto.randomBytes(32).toString("base64url")`); only SHA-256 hashes are stored in `workspace_invites.token_hash`. Raw tokens are never persisted or logged.
- **Rate Limiting:** Sliding-window rate limiting on create (`30/15m`), verify (`40/15m`), and accept (`15/15m`) invitation endpoints.
- **Role Escalation Prevention:** Server-side `canAssignInviteRole()` blocks Admins from granting `owner` and blocks Members/Clients from creating or modifying invitations (`403 Forbidden`).
- **Client Isolation:** Added server-side `requireInternalAccess(ctx)` on `/attendance`, `/work-logs`, `/reports`, and `/settings` redirecting `client` role users to `/portal` (enforced on server, not just sidebar hiding).
- **Secret Hygiene:** `SUPABASE_SECRET_KEY` is strictly server-only (`import "server-only"` in `src/services/supabase/admin.ts`) and never exposed in `NEXT_PUBLIC_*` or browser bundles.

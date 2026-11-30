# TRUVO Owner-Controlled Invitation System Report

- **Database Schema:** Extended existing `public.workspace_invites` via additive migration `supabase/migrations/0007_owner_invitations_security.sql` (`full_name`, `department_id`, `project_ids`, `personal_message`, `status`, `revoked_at`, `updated_at`) — zero duplicate tables.
- **Owner Management UI:** Implemented `src/modules/settings/components/InvitationsManager.tsx` inside Settings → Invitations (`Invite Team Member`, `Invite Client`, role selector restricting `owner` strictly to current Owners, department/client/project assignment, 24h/72h/7d expiration, Copy Link, Share, Search/Status filter, Revoke, and Regenerate Replacement).
- **Acceptance Page:** Implemented `src/app/invite/[token]/page.tsx` + `InviteAcceptView.tsx` in official TRUVO palette (`#FA3002`, `#080808`, `#F4F4F2`).
- **Non-Consuming Verification:** `GET /api/invitations/verify?token=...` validates without consuming (safe against email scanners).
- **Atomic Consumption:** `POST /api/invitations/accept` atomically transitions `status = 'pending' -> 'accepted'` with `accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()`, preventing double acceptance.
- **Link Forwarding Disclosure:** UI clearly informs the Owner that because email verification is disabled by design, possession of the link grants acceptance rights.

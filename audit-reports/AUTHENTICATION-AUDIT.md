# TRUVO Authentication Audit

- **Public self-registration removed:** `src/modules/auth/components/LoginForm.tsx` and `useAuth.ts` no longer render a public "Create account" signup flow or email-confirmation waiting screen.
- **Mandatory email verification removed for invited users:** `POST /api/invitations/accept` uses Supabase's server-side Admin API (`auth.admin.createUser({ email_confirm: true })`) strictly after validating and atomically claiming an Owner-issued invitation token.
- **Existing user login preserved:** Existing users continue signing in with email + password and password reset on `/login`.
- **Legacy link compatibility:** `/login?token=...` redirects automatically to `/invite/[token]`.
- **Existing user invitation safety:** If an invitation email already matches an existing account, acceptance requires an active matching session or valid existing password and never overwrites credentials or downgrades existing roles.

# TRUVO Production Security Configuration

## 1. Secret & Credential Boundaries
- **Vercel (Frontend):** Only public config (`NEXT_PUBLIC_*`) and `BACKEND_API_ORIGIN`. Zero Oracle credentials, wallets, or OCI private keys.
- **Oracle Cloud VM (Backend):** `/opt/truvo/secrets/backend.env` (`chmod 600`) and `/opt/truvo/secrets/oracle-wallet/` (`chmod 700` dir / `600` files), mounted read-only into the container.
- **GitHub Actions:** Uses pinned `OCI_SSH_KNOWN_HOSTS` with `StrictHostKeyChecking=yes` (never `StrictHostKeyChecking=no`).

## 2. Authentication, Sessions & CSRF
- Passwords hashed with Node.js native OpenSSL `scrypt` (RFC 7914, `N=16384, r=8, p=1`, random 16-byte salt, constant-time comparison).
- Sessions use 256-bit opaque tokens stored as SHA-256 hashes in `user_sessions` with `HttpOnly`, `Secure`, `SameSite=Lax` cookies.
- State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) require a matching `X-CSRF-Token` header verified via timing-safe hash comparison against the session's `csrf_token_hash`.
- Login brute-force protection: Fastify rate limiting (`15` req / `15m`) plus account lockout after `5` consecutive failed logins.

## 3. Multi-Tenant Authorization & SQL Safety
- Every Oracle SQL query uses named bind parameters (`:organizationId`, `:userId`) — zero string concatenation.
- `organizationId` and `role` are always resolved from the server-side Oracle session and `memberships` table, never trusted from request payloads.
- Client-role users are restricted to `client_users` membership and `client_visible = 1` records.

## 4. Network & Transport Security
- Caddy enforces automatic Let's Encrypt HTTPS, HTTP → HTTPS redirection, HSTS (`max-age=31536000; includeSubDomains; preload`), `X-Frame-Options: DENY`, and `X-Content-Type-Options: nosniff`.
- CORS enforces an exact `ALLOWED_ORIGINS` allowlist and rejects `*` in production.
- Private OCI Object Storage buckets (`truvo-assets`, `truvo-backups`) with MIME allowlist, size caps, and path-traversal sanitization.

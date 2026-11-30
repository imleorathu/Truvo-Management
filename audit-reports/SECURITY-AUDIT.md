# Application Security Audit

- **Methodology:** Bug Hunter STRIDE Threat Model (`.bug-hunter/threat-model.md`) + CWE / CVSS 3.1 scoring + live Supabase Security Advisors + `npm audit` reachability analysis.
- **Confirmed High-Severity Security Defects Fixed (8):** `BH-001` through `BH-008` (RLS self-approval/tampering guards, arbitrary storage path deletion, `admin -> owner` escalation, stored `javascript:` XSS in deliverable URLs, missing server-side approval/finance role checks, finance page data exposure).
- **Confirmed Medium-Severity Security Defects Fixed (7):** `BH-009` through `BH-015` (PostgREST filter injection, AI route timeout & client restriction, orphan file cleanup, cross-user notification leak, raw DB error leakage, search race condition, covering indexes).
- **HTTP Hardening:** Added `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` in `next.config.ts`.
- **Credential Hygiene:** Verified zero secrets in `.env.example`, `.env.docker.example`, or client bundles; `.env.local`, `.env.docker`, and `.bug-hunter/` are gitignored.

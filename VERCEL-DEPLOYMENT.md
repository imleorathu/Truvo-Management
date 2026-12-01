# TRUVO Vercel Frontend Deployment

## 1. Connect Repository to Vercel
1. Import the GitHub repository in the Vercel Dashboard.
2. Keep the **Root Directory** as `.` (Next.js 15 App Router).
3. Build command: `npm run build` | Install command: `npm ci`.

## 2. Required Vercel Environment Variables
Set these in **Project Settings → Environment Variables** (Production & Preview):

| Variable | Scope | Example |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_NAME` | Browser | `TRUVO` |
| `NEXT_PUBLIC_APP_URL` | Browser | `https://app.example.com` |
| `NEXT_PUBLIC_API_BASE_URL` | Browser | `/api` |
| `BACKEND_API_ORIGIN` | Server-only (do NOT prefix `NEXT_PUBLIC_`) | `https://api.example.com` |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser (during dual-run cutover) | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser (during dual-run cutover) | `<publishable-key>` |

> **Security Rule:** NEVER add Oracle DB passwords, `ORACLE_WALLET_*`, `SESSION_SECRET`, or OCI private keys to Vercel.

## 3. Same-Origin Proxy Routing
When `BACKEND_API_ORIGIN` is configured, `next.config.ts` rewrites `/api/v1/:path*` to `${BACKEND_API_ORIGIN}/api/v1/:path*`. This keeps `truvo_session` (HttpOnly, Secure, SameSite=Lax) cookies strictly first-party and eliminates cross-site cookie issues while preserving existing `/api/health`, `/api/search`, `/api/ai`, and `/api/auth/invite` routes.

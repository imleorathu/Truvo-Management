# TRUVO Backend Audit

- **Next.js Server APIs:** Added `/api/invitations`, `/api/invitations/[id]`, `/api/invitations/verify`, and `/api/invitations/accept` with Zod validation, rate limiting, atomic DB state transitions, and audit logging.
- **Standalone Oracle Backend (`backend/`):** Fastify 5 + TypeScript + `node-oracledb` Thin mode (`poolMin: 1, poolMax: 5`), `7/7` Vitest tests passing, live `/api/v1/health/ready` verified against `TRUVOPRD`.

# Performance & Reliability Audit

- **Database Indexes (`BH-015`):** Added 13 covering composite indexes in `0004_security_and_integrity_hardening.sql` covering dashboard, tasks, attendance, work logs, finance, notifications, and activity logs.
- **Backend Timeouts & Cancellation (`BH-010`, `BH-014`):** Added 25-second `AbortSignal.timeout` on outbound OpenAI calls and `AbortController` cancellation on `GlobalSearch`.
- **Bundle Metrics (`npm run build`):** Shared First Load JS `102 kB`; `/dashboard` route chunk `145 B` (server-fetched parallel queries via `Promise.all`), `/api/health` excluded from Supabase middleware matcher.
- **Remaining Advisory:** Supabase Performance Advisor noted 12 tables with multiple permissive RLS policies (client vs internal org split) and unindexed low-traffic FKs — safe to optimize in a future staging migration if table volumes grow significantly.

# Backend, API Routes & Server Actions Audit

## Confirmed & Fixed Backend Findings
- **`BH-003` (HIGH):** `deleteProjectFile` (`src/lib/actions.ts`) now enforces `owner`/`admin` role, loads verified `storage_path` by `id + organization_id`, deletes the DB row first (checking `error`), and removes only verified org-prefixed storage objects.
- **`BH-004` (HIGH):** `updateMemberRole` validates roles against `VALID_WORKSPACE_ROLES`, blocks non-owners from assigning or altering `owner` roles, and prevents demoting the last workspace owner.
- **`BH-006` (HIGH):** Added manager role guards on `updateTimesheetApproval` and `updateLeaveStatus`, and added `organization_id` filtering + client decision allowlist (`approved` / `revision_requested`) on `decideApproval`.
- **`BH-007` (HIGH):** Added explicit `FINANCE_ROLES` / `ADMIN_ROLES` checks, `organization_id` scoping on `recordPayment` and `startTimer`, and error checking across previously unchecked mutations.
- **`BH-009` (MEDIUM):** Fixed PostgREST `.or()` metacharacter injection and added explicit `organization_id` scoping on all 6 queries in `src/app/api/search/route.ts`.
- **`BH-010` (MEDIUM):** Blocked `client` role on `src/app/api/ai/route.ts`, scoped project budgets/invoices to finance roles, added `AbortSignal.timeout(25000)`, safe JSON parsing, and `organization_id` check on `ai_conversations` updates.
- **`BH-012` (MEDIUM):** Scoped notification reads and `markAllNotificationsRead` strictly to `.eq("user_id", ctx.user.id)`.

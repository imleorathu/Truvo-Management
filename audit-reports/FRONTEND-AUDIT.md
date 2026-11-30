# Frontend Functionality Audit

## Confirmed & Fixed Frontend Findings
- **`BH-005` (HIGH):** Sanitized `asset_url` rendering in `src/app/(app)/portal/page.tsx` and `src/components/approvals-workspace.tsx` via `sanitizeHttpUrl()` and added `rel="noopener noreferrer"`.
- **`BH-008` (HIGH):** Restricted `/finance`, `/invoices`, `/expenses`, and `/retainers` server pages to `owner`, `admin`, and `finance_manager` roles so non-finance employees cannot view retainer MRR or labour rate figures.
- **`BH-011` (MEDIUM):** Hardened `src/components/file-uploader.tsx` with MIME allowlist validation, filename traversal sanitization, and storage object rollback when DB metadata insert fails.
- **`BH-013` (MEDIUM):** Added client-role redirect to `/portal` and sanitized raw database error messages in `src/components/module-page.tsx`.
- **`BH-014` (MEDIUM):** Added `AbortController` request cancellation and unmount blur-timer cleanup in `src/components/shared/GlobalSearch.tsx`.
- **`BH-004` UI:** Restricted the `owner` role dropdown option in `src/app/(app)/users/page.tsx` to current workspace owners.

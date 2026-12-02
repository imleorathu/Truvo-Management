# Department management implementation

Date: 2026-12-02

Implementation is local and validated. Production migration, deployment and live acceptance testing are pending database access.

## 1. Existing functionality inspected

Inspected the Departments page and create form, Next.js department API, Oracle Fastify department API, both version-controlled schemas, workspace membership, profiles, invitations, centralized role permissions, authentication, navigation, shared avatar component, team directory, user administration, workload, attendance, work logs, dashboard and project access.

Vercel's existing production project is `truvo-agency-os`. Its configured environment has Supabase authentication/database keys and no `BACKEND_API_ORIGIN`. Read-only production queries confirmed that departments and workspace memberships currently use the Supabase schema. Oracle exists as a separate backend implementation in this repository, with no local production connection credentials or configured deployment host available. This work does not switch databases.

## 2. Creation improvements

The existing Departments page now loads actual API results, supports search, status filtering and sorting, and opens a creation form. Creation accepts name, description, optional manager, selected existing members and status. The searchable member picker shows existing shared avatars, names, email, role and current department. It supports multiple selections, deselection and removable chips. The selected manager is included as a member when saved.

The form remains open on failure. Success is reported only after the database transaction succeeds, then the listing refreshes. A refresh failure after a successful write is reported as a refresh error rather than asking users to repeat a completed write. Empty departments are supported, consistent with the existing optional membership model.

## 3. Assignment model

One department per user per workspace, using `memberships.department_id`, matches the existing Oracle relationship. No second membership table or duplicate user account is introduced. Existing Supabase assignments are backfilled from profiles, then matching legacy department names. Users assigned elsewhere must be removed from the previous department before assignment. Membership does not change application roles.

## 4. Department details

`/departments/[departmentId]` displays overview, manager, creation date, status, member counts, active counts and assigned members. Member rows include shared avatars, email, application role, job designation and assignment date when recorded. Historical dates are not invented. Profile links open the existing team profile modal.

## 5. Membership changes

Authorized managers can add multiple existing internal users and remove members after confirmation. Removing a department manager requires clearing or reassigning the manager first. Manager assignment and department deletion are restricted to owners/admins. Removal updates the relationship; it does not delete users, tasks, project assignments or activity history.

## 6. Database changes

- Supabase: `supabase/migrations/0014_department_management.sql` adds department status, creator and update metadata; adds workspace department membership metadata; backfills existing assignments; adds normalized name uniqueness, an assignment index and tenant foreign key; installs a transactional command and scoped read policies; prevents direct profile/membership edits from bypassing assignment authorization.
- Oracle: `infrastructure/oracle/migrations/0010_department_management.sql` extends the existing tables with status, creator, assignment dates, actor metadata, normalized name uniqueness, tenant integrity and the expanded role constraint.
- No production migrations have been applied. Oracle SQL has not been executed against a live Oracle database.

## 7. APIs

Existing paths remain in use:

- `GET /api/v1/departments`: visible departments and authorized picker options.
- `POST /api/v1/departments`: transactional department creation and membership assignment.
- `DELETE /api/v1/departments?id=...`: administrator deletion with relationship cleanup.
- `GET /api/v1/departments/[departmentId]`: scoped details.
- `PATCH /api/v1/departments/[departmentId]`: metadata/manager update, add members or remove a member.

Next.js uses the authenticated Supabase identity and transactional database function. Oracle uses the existing session middleware, explicit CSRF checks and one Oracle connection/transaction for the entire mutation. Tenant and user identity are taken from the authenticated server context.

Older department server actions now use the same transactional command. Profile forms no longer offer self-service department reassignment. Invitation acceptance populates workspace assignments. Team, user administration, profile, project member labels and dashboard readers use workspace membership. Team and workload offer department filters. Attendance/work logs continue to refer to existing user IDs; assignment does not rewrite historical records.

## 8. Permissions

| Role | Department visibility | Changes |
| --- | --- | --- |
| Owner / Admin | All workspace departments | Full management |
| Department Manager | Assigned or led departments | Manage members and metadata only where they are the assigned lead; cannot create/delete departments or change managers |
| Project Manager | Workspace departments | Read only |
| Team Member | Own department | Read only |
| Account Manager / Finance Manager | No access by default | None |
| Freelancer | No access by default | None |
| Client | Denied | None |

The existing permission catalog is retained; team members receive `departments.view` with row-level scope. Department management never grants project membership. An existing department-based project visibility shortcut was removed and regression tested; explicit project membership and other existing project permission rules remain.

## 9. Verification

Passed:

- `npm --prefix backend test`: 23 tests, including department transaction/service tests, direct API authentication/CSRF/validation tests, and project isolation regression tests.
- `bash tests/departments/run-database-tests.sh`: real isolated PostgreSQL 15 instance; migration application, create/add/remove, manager protection and reassignment, member deduplication, case-insensitive department duplicates, invalid/client/cross-workspace assignments, scoped visibility and RLS, direct-write bypass rejection, rollback after writes, persistence across connections, six concurrent creates, and competing concurrent assignments.
- `npm run lint`: passed across frontend/backend source and backend tests.
- Frontend and backend TypeScript checks.
- Frontend and backend production builds.

The Oracle service/API tests use a mocked database connection. They do not demonstrate live Oracle persistence. Browser acceptance tests with real Owner/Manager/unrelated-user sessions have not run because sign-in is pending. Network-failure UI behavior is implemented but has not been browser tested.

The lint command was corrected to check application/backend source and backend tests rather than generated output, dependencies or local agent tooling.

## 10. Build

`npm run build` and `npm --prefix backend run build` passed. Both include TypeScript compilation; the frontend production build also runs the configured Next.js lint checks.

## 11. Deployment

Not deployed. The new application code requires its database migration first. Deploying against the current production schema would break department loading. Supabase browser access was handed to the user for sign-in; deployment can continue after access returns. Existing deployment remains unchanged. Backend changes are local, not pushed to trigger production CI.

## 12. Existing live URL

https://truvo-agency-os.vercel.app

This is the existing production alias, verified with Vercel inspection. It does not yet contain this implementation.

## 13. Remaining work and release order

1. Complete the pending Supabase browser sign-in.
2. Read-only production preflight found three departments and zero normalized name conflicts. Check assignments using the queries below. Resolve any conflicts without deleting existing records.
3. Apply migration 0014 to the currently active Supabase database, then deploy to the existing Vercel project and verify actual browser workflows with authorized test accounts.
4. Check live department creation, immediate listing, manager assignment, add/remove, persisted membership, unrelated-user/client denial, profile/workload synchronization, and production logs.
5. To activate Oracle separately, provide the actual Oracle/backend deployment connection. Inspect its live schema and migration history, preflight duplicate names and cross-tenant assignments, test/apply migration 0010, deploy the backend and verify real Oracle transactions. Oracle activation also requires the existing application's authentication/API cutover to be completed; this change does not attempt that cutover.

Supabase preflight (read only):

```sql
select organization_id, lower(btrim(name)) as normalized_name, count(*)
from public.departments group by organization_id, lower(btrim(name)) having count(*) > 1;

select m.organization_id, m.user_id, p.department_id, d.organization_id as department_org
from public.memberships m join public.profiles p on p.id=m.user_id
join public.departments d on d.id=p.department_id
where m.organization_id<>d.organization_id;
```

Oracle preflight (read only):

```sql
SELECT organization_id, LOWER(TRIM(name)), COUNT(*)
FROM departments GROUP BY organization_id, LOWER(TRIM(name)) HAVING COUNT(*) > 1;

SELECT m.id, m.organization_id, m.department_id
FROM memberships m JOIN departments d ON d.id=m.department_id
WHERE m.organization_id<>d.organization_id;
```

Oracle DDL commits implicitly. Run these checks and inspect migration history before applying; a failed Oracle DDL migration may need repair before retrying. Supabase migration 0014 is wrapped in a transaction and rolls back if a constraint cannot be installed.

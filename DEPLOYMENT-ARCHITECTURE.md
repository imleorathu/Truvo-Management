# TRUVO production deployment architecture

## Current system (audited 2026-11-30)

- The repository root is a Next.js 15, React 19, TypeScript and Tailwind application. `package.json` has a single Next.js build. There is no standalone backend package or Oracle driver.
- The browser and server use Supabase Auth and PostgREST. At least 61 source files refer to Supabase, including authentication, workspace context, 11 modules, server actions and four Next.js API routes. `src/lib/actions.ts` holds many business operations as Next.js server actions.
- PostgreSQL schema, row security and invite bootstrapping are defined in `supabase/migrations/0001` through `0006`. Business data and identity are both hosted by Supabase today.
- `src/components/file-uploader.tsx` uploads directly from the browser to the `truvo-files` Supabase bucket. File removal also uses Supabase Storage. No Oracle Object Storage adapter exists.
- The API routes cover AI, search, invite lookup and a process-only health endpoint. No standalone `/api/v1` backend or database readiness endpoint exists.
- `Dockerfile` and `docker-compose.yml` package the entire Next.js app. The image is not a dedicated backend; Compose publishes port 3000. `next.config.ts` enables standalone output only for Docker builds. Cloudflare deployment configuration is present. No Vercel or GitHub Actions workflow exists.
- No backend scheduler or realtime channel was found in source. Browser timers support attendance and time tracking views.

## Target system from the supplied deployment specification

Vercel serves the Next.js interface. Browser business requests reach an HTTPS API on the Oracle VM, preferably through a same-origin rewrite. A dedicated Node.js backend owns authentication, authorization, business logic, database access and private file operations. Caddy terminates HTTPS. Oracle Autonomous Database stores relational data and Oracle Object Storage stores private files. GitHub Actions builds and deploys the backend container after checks.

## Migration boundaries and sequence

1. Inventory every Supabase table, policy, function, query and storage operation. Define equivalent API contracts and tenant authorization rules before moving calls.
2. Create and test Oracle schema and migration scripts on an isolated database. PostgreSQL SQL and RLS cannot be applied directly to Oracle; tenant checks must move into the backend and be tested for cross-organization access.
3. Implement the backend with bounded Oracle connection pooling, auth sessions, request validation, audit trails and a private Object Storage adapter. Keep the current Supabase production system operating during migration.
4. Move each frontend module from direct Supabase access and server actions to the shared API client, with contract and end-to-end tests. Migrate identities with a verified password reset or other supported transition; password hashes and active Supabase sessions cannot be assumed portable.
5. Prepare ARM64 backend container, Compose, Caddy, CI/CD, backup/restore and Vercel rewrite. Deploy to a test environment and verify data counts, permissions, files and workflows before production cutover.

## External prerequisites and cutover gate

The user supplied OCI tenancy `leorathu` and region `ap-singapore-1`. The repository still has no Oracle VM, Autonomous Database connection, Object Storage namespace/bucket, domain, Vercel project, or associated credentials recorded. The Oracle console could not be accessed from this environment, and no local OCI CLI configuration exists. Those resources and DNS access must be supplied through their consoles or secret stores. Do not commit wallets or secrets. Do not modify production data or claim an Oracle deployment until a backup, isolated migration rehearsal and explicit cutover approval are complete.

## Verified provider constraints

Oracle's current Always Free documentation lists 2 Ampere A1 OCPUs and 12 GB RAM equivalent for an Always Free tenancy; the attachment's 2 OCPU/12 GB target fits that published allocation. Autonomous Database defaults to mTLS on port 1522. A wallet or an explicitly enabled TLS connection mode is required for a real connection; the connection mode must be verified on the provisioned database. See Oracle's Always Free and Autonomous Database connection documentation before provisioning.

## Current preparation status

The existing frontend compiles locally. `.github/workflows/frontend-ci.yml` runs type checks, lint and production build with placeholder public Supabase values; it does not deploy. Oracle service integration and cutover remain pending on provisioned resources and a tested data migration.

## Access status

The GitHub frontend CI run for commit `b9c6e84` passed. OCI provisioning and Vercel project connection are unverified. The linked Oracle page identifies a sign-in destination, not provisioned resources. Set up an OCI CLI profile locally using Oracle's official `oci setup config` procedure, or provide an accessible authenticated console session. Keep the private key and database wallet outside the repository.

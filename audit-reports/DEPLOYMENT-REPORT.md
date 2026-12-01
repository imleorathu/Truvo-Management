# TRUVO Deployment Report

- **Production Frontend URL:** https://truvo-agency-os.vercel.app
- **Vercel Project:** `imleorathus-projects/truvo-agency-os` (GitHub: `imleorathu/Truvo-Management`, branch `deployment/oracle-vercel-production`)
- **Primary Active Database:** Supabase PostgreSQL (`ouiufshndewnfqydvayo`) with `0007_owner_invitations_security` applied live.
- **Oracle Autonomous AI Database (`TRUVOPRD`):** Live & available in `ap-singapore-1` (`43` tables, `106` indexes), verified via `TRUVO_APP` Thin mode.
- **Oracle Always Free Compute VM:** Pending `ap-singapore-1` Always Free host capacity (`500 Out of host capacity` on both `VM.Standard.A1.Flex` and `VM.Standard.E2.1.Micro`; paid shapes intentionally not provisioned).

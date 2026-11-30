# Cloudflare Workers deployment notes

1. Push the project to GitHub.
2. Install dependencies locally and run `npm run build`.
3. Follow the current Cloudflare OpenNext guide: https://opennext.js.org/cloudflare and https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/.
4. Authenticate: `npx wrangler login`.
5. Preview: `npm run cf:preview`.
6. Deploy: `npm run cf:deploy`.
7. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Cloudflare Worker variables for both build and runtime where required. Add `OPENAI_API_KEY` as a secret only if using the AI endpoint.
8. Add your deployed origin and `/auth/callback` redirect to Supabase Auth URL configuration.

Adapter and framework versions change. If OpenNext reports incompatibilities, check its current compatibility matrix rather than blindly pinning an old version.

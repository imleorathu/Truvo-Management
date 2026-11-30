# TRUVO Workspace (Agency OS)

Production-ready modular Next.js 15 + React 19 + TypeScript + Tailwind CSS + Supabase operating system for TRUVO Digital Agency — managing projects, tasks, daily attendance, work logs & timesheets, clients, campaigns, creative approvals, finance, reports, automations, and team administration.

## Modular Folder Architecture

```text
truvo-agency-os/
├── public/
│   ├── brand/                 # Official TRUVO logos (truvo-logo.png, truvo-mark.png)
│   ├── icons/                 # App & favicon assets (truvo-icon.png)
│   └── images/                # Static imagery
│
├── src/
│   ├── app/                   # Thin App Router layer (routing, layouts, loading/error boundaries, API routes)
│   │   ├── login/             # Public auth route -> @/modules/auth
│   │   ├── (app)/             # Authenticated workspace shell (@/components/layout)
│   │   │   ├── dashboard/     # Executive dashboard -> @/modules/dashboard
│   │   │   ├── attendance/    # Daily attendance -> @/modules/attendance
│   │   │   ├── projects/      # Projects list & [id] details -> @/modules/projects
│   │   │   ├── tasks/         # Kanban / List / Table tasks -> @/modules/tasks
│   │   │   ├── work-logs/     # Live timers & weekly timesheets -> @/modules/work-logs
│   │   │   ├── time-tracking/ # Legacy alias -> @/modules/work-logs
│   │   │   ├── reports/       # Analytics & CSV exports -> @/modules/reports
│   │   │   ├── settings/      # Workspace settings -> @/modules/settings
│   │   │   ├── profile/       # Personal profile & security -> @/modules/profile
│   │   │   └── ...            # Preserved agency routes (clients, campaigns, approvals, finance, portal, etc.)
│   │   ├── api/               # Route handlers (/api/search, /api/ai)
│   │   ├── auth/callback/     # Supabase OAuth / email callback
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── loading.tsx
│   │   ├── error.tsx
│   │   └── not-found.tsx
│   │
│   ├── modules/               # Domain-driven feature modules
│   │   ├── auth/              # LoginForm, PasswordResetForm, useAuth, auth.service, auth.schema
│   │   ├── dashboard/         # DashboardView, dashboard.service (incl. live attendance today)
│   │   ├── attendance/        # Clock-in/out, breaks, late detection, corrections, monthly calendar
│   │   ├── projects/          # ProjectsView (Kanban/List/Table/Calendar/Gantt), ProjectDetailsView
│   │   ├── tasks/             # TasksView (Kanban/List/Table), SlideOverSheet inspector, useTaskBoard
│   │   ├── work-logs/         # WorkLogsView, live timer, weekly timesheet, approvals
│   │   ├── reports/           # ReportsView (Projects/Attendance/Work logs/Team/Clients/Campaigns/Financials + CSV)
│   │   ├── settings/          # Tabbed workspace settings, brand tokens, theme, security, integrations
│   │   └── profile/           # User profile editor, availability, password change, personal activity
│   │
│   ├── components/
│   │   ├── ui/                # Reusable primitives (Button, Card, Input, Select, Textarea, StatusPill)
│   │   ├── layout/            # AppShell, AppLayout, AppSidebar, AppHeader, MobileNavigation, Breadcrumbs, UserMenu, WorkspaceSwitcher
│   │   ├── shared/            # EmptyState, LoadingState, ErrorState, ConfirmDialog, GlobalSearch, NotificationCenter
│   │   ├── brand/             # Official TruvoLogo component
│   │   └── apple/             # SegmentedControl, SlideOverSheet
│   │
│   ├── hooks/                 # Shared hooks (useTheme, useDebounce)
│   ├── services/
│   │   ├── supabase/          # Browser client, server client, middleware session refresh, workspace context
│   │   ├── notifications/     # Notification service
│   │   └── integrations/      # Automation engine & external integration services
│   ├── types/                 # Shared workspace & common TypeScript types
│   ├── utils/                 # cn, formatCurrency, formatMinutes, timezone date helpers, motion constants
│   ├── config/                # Official brand tokens, navigation tree, module registry
│   └── middleware.ts          # Next.js middleware calling @/services/supabase/middleware
│
├── supabase/
│   ├── migrations/
│   │   ├── 0001_initial_schema.sql
│   │   ├── 0002_truvo_agency_os.sql
│   │   └── 0003_attendance.sql
│   ├── seed.sql
│   └── config.toml
│
├── tsconfig.json              # Strict TypeScript with @/modules/*, @/components/*, @/services/*, etc.
├── next.config.ts
├── wrangler.jsonc
└── .env.example
```

## Official TRUVO Brand Palette

- **TRUVO Orange:** `#FA3002`
- **TRUVO Black:** `#080808`
- **TRUVO Off-White:** `#F4F4F2`

## Path Aliases (`tsconfig.json`)

- `@/app/*` → `src/app/*`
- `@/modules/*` → `src/modules/*`
- `@/components/*` → `src/components/*`
- `@/hooks/*` → `src/hooks/*`
- `@/services/*` → `src/services/*`
- `@/types/*` → `src/types/*`
- `@/utils/*` → `src/utils/*`
- `@/config/*` → `src/config/*`

## Environment Variables

Copy `.env.example` to `.env.local` and supply your Supabase credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Server-only secrets (never prefix with NEXT_PUBLIC_)
SUPABASE_SECRET_KEY=
OPENAI_API_KEY=
```

## Database Setup (Supabase)

Run migrations in order inside the Supabase SQL Editor or via Supabase CLI:

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_truvo_agency_os.sql`
3. `supabase/migrations/0003_attendance.sql`
4. `supabase/migrations/0004_security_and_integrity_hardening.sql`
5. `supabase/migrations/0005_fix_signup_and_invites.sql`
6. `supabase/migrations/0006_idempotent_signup_bootstrap.sql`

Every table enforces PostgreSQL Row Level Security (RLS) scoped to `organization_id` and user/role permissions.

## Local Development & Verification

```bash
npm install
npm run dev          # Start local dev server
npm run typecheck    # Strict TypeScript check (tsc --noEmit)
npm run lint         # ESLint check
npm run build        # Production build
```

## Docker Deployment (Production & Development)

Full container documentation is available in [`docker/README.md`](./docker/README.md).

1. Create your Docker environment file:

```bash
cp .env.docker.example .env.docker
```

2. Common Docker Compose commands:

```bash
# Build production image
docker compose --env-file .env.docker build

# Start production container
docker compose --env-file .env.docker up -d

# Check container status and health
docker compose ps

# Follow container logs
docker compose logs -f truvo-app

# Rebuild and restart production
docker compose --env-file .env.docker up -d --build

# Stop production container
docker compose down

# Start local development with hot reload
docker compose -f docker-compose.dev.yml up --build

# Stop development container
docker compose -f docker-compose.dev.yml down
```

- Health check endpoint: `GET /api/health`
- Standalone Next.js output is enabled exclusively when `DOCKER_BUILD=true`, keeping Cloudflare deployment fully compatible.

## Cloudflare Workers Deployment (`@opennextjs/cloudflare`)

```bash
npm run cf:preview   # Build and preview locally on Wrangler
npm run cf:deploy    # Deploy to Cloudflare Workers
```

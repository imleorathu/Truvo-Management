-- Migration 0007: Owner-Controlled Invitations & Performance Indexes (Pure Additive DDL)

ALTER TABLE public.workspace_invites
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS project_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS personal_message text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

UPDATE public.workspace_invites
SET status = CASE
  WHEN accepted_at IS NOT NULL THEN 'accepted'
  WHEN revoked_at IS NOT NULL THEN 'revoked'
  WHEN expires_at < now() THEN 'expired'
  ELSE 'pending'
END
WHERE status = 'pending' AND (accepted_at IS NOT NULL OR revoked_at IS NOT NULL OR expires_at < now());

CREATE INDEX IF NOT EXISTS idx_workspace_invites_org_status_created
  ON public.workspace_invites (organization_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_workspace_invites_token_hash
  ON public.workspace_invites (token_hash);

CREATE INDEX IF NOT EXISTS idx_workspace_invites_org_email_status
  ON public.workspace_invites (organization_id, lower(email), status);

-- Performance indexes for hot tenant-scoped dashboard/module queries
CREATE INDEX IF NOT EXISTS idx_tasks_org_status_due
  ON public.tasks (organization_id, status, due_date);

CREATE INDEX IF NOT EXISTS idx_projects_org_status_updated
  ON public.projects (organization_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_org_user_date
  ON public.attendance_records (organization_id, user_id, work_date DESC);

CREATE INDEX IF NOT EXISTS idx_time_entries_org_user_started
  ON public.time_entries (organization_id, user_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_org_user_created
  ON public.notifications (organization_id, user_id, created_at DESC);

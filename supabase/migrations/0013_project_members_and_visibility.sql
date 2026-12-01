-- Migration 0013: Project Member Metadata, Backfill & Visibility Indexes
-- Purely additive, idempotent, zero destructive operations.

ALTER TABLE public.project_members
  ADD COLUMN IF NOT EXISTS added_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';

CREATE INDEX IF NOT EXISTS idx_project_members_org_user
  ON public.project_members (organization_id, user_id, project_id);

CREATE INDEX IF NOT EXISTS idx_project_members_project
  ON public.project_members (project_id, user_id);

-- Backfill existing project creators & managers into project_members so no existing project loses access
INSERT INTO public.project_members (organization_id, project_id, user_id, project_role, added_by, status)
SELECT p.organization_id, p.id, p.manager_id, 'project_manager', p.created_by, 'active'
FROM public.projects p
WHERE p.manager_id IS NOT NULL
ON CONFLICT (project_id, user_id) DO NOTHING;

INSERT INTO public.project_members (organization_id, project_id, user_id, project_role, added_by, status)
SELECT p.organization_id, p.id, p.created_by, 'project_manager', p.created_by, 'active'
FROM public.projects p
WHERE p.created_by IS NOT NULL
ON CONFLICT (project_id, user_id) DO NOTHING;

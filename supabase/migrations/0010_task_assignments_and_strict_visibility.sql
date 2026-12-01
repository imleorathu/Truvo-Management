-- Migration 0010: Normalized task_assignments + Strict Database-Level Task Visibility Isolation
-- Ensures:
--   * Owner / Admin / Managers see ALL organization tasks, checklists, comments, and activities.
--   * Team Members / Freelancers see ONLY tasks assigned to them (via tasks.assignee_id, reviewer_id,
--     or task_assignments.assigned_user_id). Another member's private tasks are invisible even via direct API/URL.
--   * Zero existing data is deleted; existing task assignments are backfilled idempotently.

CREATE TABLE IF NOT EXISTS public.task_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  assigned_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_by_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_task_assignments_task_user UNIQUE (task_id, assigned_user_id)
);

CREATE INDEX IF NOT EXISTS idx_task_assignments_org_user
  ON public.task_assignments (organization_id, assigned_user_id, task_id);

CREATE INDEX IF NOT EXISTS idx_task_assignments_task
  ON public.task_assignments (task_id, assigned_user_id);

ALTER TABLE public.task_assignments ENABLE ROW LEVEL SECURITY;

-- Backfill existing task assignments without losing any records
INSERT INTO public.task_assignments (organization_id, task_id, assigned_user_id, assigned_by_user_id, assigned_at)
SELECT t.organization_id, t.id, t.assignee_id, t.created_by, COALESCE(t.created_at, now())
FROM public.tasks t
WHERE t.assignee_id IS NOT NULL
ON CONFLICT (task_id, assigned_user_id) DO NOTHING;

-- Keep task_assignments synchronized whenever tasks.assignee_id is inserted or updated
CREATE OR REPLACE FUNCTION public.sync_task_assignment_from_task()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  IF NEW.assignee_id IS NOT NULL THEN
    INSERT INTO public.task_assignments (organization_id, task_id, assigned_user_id, assigned_by_user_id)
    VALUES (NEW.organization_id, NEW.id, NEW.assignee_id, COALESCE(auth.uid(), NEW.created_by))
    ON CONFLICT (task_id, assigned_user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_sync_task_assignment_from_task'
  ) THEN
    CREATE TRIGGER trg_sync_task_assignment_from_task
      AFTER INSERT OR UPDATE OF assignee_id ON public.tasks
      FOR EACH ROW
      EXECUTE FUNCTION public.sync_task_assignment_from_task();
  END IF;
END;
$$;

-- Authoritative task visibility predicate enforced at the PostgreSQL RLS layer
CREATE OR REPLACE FUNCTION public.can_access_task(
  p_org_id uuid,
  p_task_id uuid,
  p_assignee_id uuid,
  p_reviewer_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT
    public.has_org_role(
      p_org_id,
      ARRAY['owner'::text, 'admin'::text, 'project_manager'::text, 'department_manager'::text, 'account_manager'::text]
    )
    OR (
      public.is_internal_org_member(p_org_id)
      AND (
        p_assignee_id = auth.uid()
        OR p_reviewer_id = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM public.task_assignments ta
          WHERE ta.task_id = p_task_id
            AND ta.organization_id = p_org_id
            AND ta.assigned_user_id = auth.uid()
        )
      )
    );
$$;

-- RLS Policies for task_assignments
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'task_assignments' AND policyname = 'task_assignments read authorized'
  ) THEN
    CREATE POLICY "task_assignments read authorized"
      ON public.task_assignments FOR SELECT
      USING (
        public.has_org_role(
          organization_id,
          ARRAY['owner'::text, 'admin'::text, 'project_manager'::text, 'department_manager'::text, 'account_manager'::text]
        )
        OR assigned_user_id = auth.uid()
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'task_assignments' AND policyname = 'task_assignments manage leaders'
  ) THEN
    CREATE POLICY "task_assignments manage leaders"
      ON public.task_assignments FOR ALL
      USING (
        public.has_org_role(
          organization_id,
          ARRAY['owner'::text, 'admin'::text, 'project_manager'::text, 'department_manager'::text, 'account_manager'::text]
        )
      )
      WITH CHECK (
        public.has_org_role(
          organization_id,
          ARRAY['owner'::text, 'admin'::text, 'project_manager'::text, 'department_manager'::text, 'account_manager'::text]
        )
      );
  END IF;
END;
$$;

-- Tighten existing RLS policies on tasks, task_checklists, comments, and activity_logs (pure ALTER POLICY, zero DROP)
ALTER POLICY "tasks read org" ON public.tasks
  USING (public.can_access_task(organization_id, id, assignee_id, reviewer_id));

ALTER POLICY "tasks update org" ON public.tasks
  USING (public.can_access_task(organization_id, id, assignee_id, reviewer_id));

ALTER POLICY "task_checklists read org" ON public.task_checklists
  USING (
    EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_checklists.task_id
        AND public.can_access_task(t.organization_id, t.id, t.assignee_id, t.reviewer_id)
    )
  );

ALTER POLICY "task_checklists update org" ON public.task_checklists
  USING (
    EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_checklists.task_id
        AND public.can_access_task(t.organization_id, t.id, t.assignee_id, t.reviewer_id)
    )
  );

ALTER POLICY "comments read org" ON public.comments
  USING (
    CASE
      WHEN entity_type IN ('task', 'tasks') THEN
        EXISTS (
          SELECT 1 FROM public.tasks t
          WHERE t.id = comments.entity_id
            AND public.can_access_task(t.organization_id, t.id, t.assignee_id, t.reviewer_id)
        )
      ELSE public.is_internal_org_member(organization_id)
    END
  );

ALTER POLICY "activity_logs read org" ON public.activity_logs
  USING (
    public.has_org_role(
      organization_id,
      ARRAY['owner'::text, 'admin'::text, 'project_manager'::text, 'department_manager'::text, 'account_manager'::text]
    )
    OR actor_id = auth.uid()
    OR (
      entity_type IN ('task', 'tasks')
      AND EXISTS (
        SELECT 1 FROM public.tasks t
        WHERE t.id = activity_logs.entity_id
          AND public.can_access_task(t.organization_id, t.id, t.assignee_id, t.reviewer_id)
      )
    )
  );

NOTIFY pgrst, 'reload schema';

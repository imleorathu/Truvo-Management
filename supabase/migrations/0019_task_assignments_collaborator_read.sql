-- Migration 0019: Allow assigned task collaborators to view all co-assignees on their authorized tasks
-- Preserves strict task isolation: unrelated users still see zero rows for tasks they are not assigned to.

CREATE OR REPLACE FUNCTION public.is_assigned_to_task(
  p_org_id uuid,
  p_task_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT
    public.is_internal_org_member(p_org_id)
    AND (
      EXISTS (
        SELECT 1
        FROM public.task_assignments ta
        WHERE ta.organization_id = p_org_id
          AND ta.task_id = p_task_id
          AND ta.assigned_user_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1
        FROM public.tasks t
        WHERE t.id = p_task_id
          AND t.organization_id = p_org_id
          AND (t.assignee_id = auth.uid() OR t.reviewer_id = auth.uid())
      )
    );
$$;

DROP POLICY IF EXISTS "task_assignments read task collaborators" ON public.task_assignments;
CREATE POLICY "task_assignments read task collaborators"
  ON public.task_assignments
  FOR SELECT
  TO authenticated
  USING (public.is_assigned_to_task(organization_id, task_id));

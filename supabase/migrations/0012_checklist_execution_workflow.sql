-- Migration 0012: My Works Checklist Execution, Per-Assignee Progress Tracking & Comment History
-- Purely additive, idempotent, zero destructive operations.

-- 1. Extend tasks with completion metadata
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS completed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 2. Extend task_checklists with creator reference
ALTER TABLE public.task_checklists
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 3. Per-assignee checklist completion state (supports independent progress per assigned user)
CREATE TABLE IF NOT EXISTS public.task_checklist_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  checklist_item_id uuid NOT NULL REFERENCES public.task_checklists(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  assigned_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_completed boolean NOT NULL DEFAULT false,
  completed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_checklist_completion_item_user UNIQUE (checklist_item_id, assigned_user_id)
);

CREATE INDEX IF NOT EXISTS idx_checklist_completions_task_user
  ON public.task_checklist_completions (task_id, assigned_user_id);

CREATE INDEX IF NOT EXISTS idx_checklist_completions_org_user
  ON public.task_checklist_completions (organization_id, assigned_user_id);

-- 4. Immutable checklist item comment & completion history
CREATE TABLE IF NOT EXISTS public.task_checklist_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  checklist_item_id uuid NOT NULL REFERENCES public.task_checklists(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  assigned_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action_type text NOT NULL DEFAULT 'completed' CHECK (action_type IN ('completed', 'reopened', 'comment')),
  comment_text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_checklist_comments_item_user
  ON public.task_checklist_comments (checklist_item_id, assigned_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_checklist_comments_task
  ON public.task_checklist_comments (task_id, created_at DESC);

-- 5. Enable Row Level Security
ALTER TABLE public.task_checklist_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_checklist_comments ENABLE ROW LEVEL SECURITY;

-- 6. Strict RLS Policies aligned with can_access_task()
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'task_checklist_completions' AND policyname = 'checklist_completions read authorized'
  ) THEN
    CREATE POLICY "checklist_completions read authorized"
      ON public.task_checklist_completions FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.tasks t
          WHERE t.id = task_checklist_completions.task_id
            AND t.organization_id = task_checklist_completions.organization_id
            AND public.can_access_task(t.organization_id, t.id, t.assignee_id, t.reviewer_id)
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'task_checklist_completions' AND policyname = 'checklist_completions write own'
  ) THEN
    CREATE POLICY "checklist_completions write own"
      ON public.task_checklist_completions FOR ALL TO authenticated
      USING (
        assigned_user_id = auth.uid()
        AND EXISTS (
          SELECT 1 FROM public.tasks t
          WHERE t.id = task_checklist_completions.task_id
            AND t.organization_id = task_checklist_completions.organization_id
            AND public.can_access_task(t.organization_id, t.id, t.assignee_id, t.reviewer_id)
        )
      )
      WITH CHECK (
        assigned_user_id = auth.uid()
        AND EXISTS (
          SELECT 1 FROM public.tasks t
          WHERE t.id = task_checklist_completions.task_id
            AND t.organization_id = task_checklist_completions.organization_id
            AND public.can_access_task(t.organization_id, t.id, t.assignee_id, t.reviewer_id)
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'task_checklist_comments' AND policyname = 'checklist_comments read authorized'
  ) THEN
    CREATE POLICY "checklist_comments read authorized"
      ON public.task_checklist_comments FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.tasks t
          WHERE t.id = task_checklist_comments.task_id
            AND t.organization_id = task_checklist_comments.organization_id
            AND public.can_access_task(t.organization_id, t.id, t.assignee_id, t.reviewer_id)
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'task_checklist_comments' AND policyname = 'checklist_comments insert own'
  ) THEN
    CREATE POLICY "checklist_comments insert own"
      ON public.task_checklist_comments FOR INSERT TO authenticated
      WITH CHECK (
        author_user_id = auth.uid()
        AND assigned_user_id = auth.uid()
        AND EXISTS (
          SELECT 1 FROM public.tasks t
          WHERE t.id = task_checklist_comments.task_id
            AND t.organization_id = task_checklist_comments.organization_id
            AND public.can_access_task(t.organization_id, t.id, t.assignee_id, t.reviewer_id)
        )
      );
  END IF;
END;
$$;

-- 7. Atomic transactional RPC for checklist completion / reopen with mandatory comment
CREATE OR REPLACE FUNCTION public.submit_checklist_item_action(
  p_org_id uuid,
  p_task_id uuid,
  p_checklist_item_id uuid,
  p_user_id uuid,
  p_action text,
  p_comment_text text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_now timestamptz := now();
  v_comment_id uuid;
  v_completion_id uuid;
  v_is_completed boolean := (p_action = 'completed');
  v_clean_comment text := trim(COALESCE(p_comment_text, ''));
BEGIN
  IF p_action NOT IN ('completed', 'reopened') THEN
    RAISE EXCEPTION 'Invalid checklist action: %', p_action;
  END IF;

  IF p_action = 'completed' AND length(v_clean_comment) = 0 THEN
    RAISE EXCEPTION 'A completion comment is required to mark a checklist item completed.';
  END IF;

  IF p_action = 'reopened' AND length(v_clean_comment) = 0 THEN
    v_clean_comment := 'Reopened checklist item for additional work.';
  END IF;

  -- Verify checklist item belongs to the task and organization
  IF NOT EXISTS (
    SELECT 1 FROM public.task_checklists tc
    WHERE tc.id = p_checklist_item_id
      AND tc.task_id = p_task_id
      AND tc.organization_id = p_org_id
  ) THEN
    RAISE EXCEPTION 'Checklist item not found for this task.';
  END IF;

  -- 1) Save comment first (atomic transaction: if this fails, completion is rolled back)
  INSERT INTO public.task_checklist_comments (
    organization_id,
    checklist_item_id,
    task_id,
    assigned_user_id,
    author_user_id,
    action_type,
    comment_text,
    created_at
  )
  VALUES (
    p_org_id,
    p_checklist_item_id,
    p_task_id,
    p_user_id,
    p_user_id,
    p_action,
    v_clean_comment,
    v_now
  )
  RETURNING id INTO v_comment_id;

  -- 2) Upsert per-assignee completion state (preserving previous completed_at on reopen via history)
  INSERT INTO public.task_checklist_completions (
    organization_id,
    checklist_item_id,
    task_id,
    assigned_user_id,
    is_completed,
    completed_by,
    completed_at,
    updated_at
  )
  VALUES (
    p_org_id,
    p_checklist_item_id,
    p_task_id,
    p_user_id,
    v_is_completed,
    CASE WHEN v_is_completed THEN p_user_id ELSE NULL END,
    CASE WHEN v_is_completed THEN v_now ELSE NULL END,
    v_now
  )
  ON CONFLICT (checklist_item_id, assigned_user_id)
  DO UPDATE SET
    is_completed = EXCLUDED.is_completed,
    completed_by = CASE WHEN EXCLUDED.is_completed THEN p_user_id ELSE task_checklist_completions.completed_by END,
    completed_at = CASE WHEN EXCLUDED.is_completed THEN v_now ELSE task_checklist_completions.completed_at END,
    updated_at = v_now
  RETURNING id INTO v_completion_id;

  -- 3) Keep legacy task_checklists.completed in sync for primary assignee / single-assignee views
  UPDATE public.task_checklists
  SET completed = v_is_completed
  WHERE id = p_checklist_item_id
    AND organization_id = p_org_id
    AND EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = p_task_id
        AND (t.assignee_id = p_user_id OR t.assignee_id IS NULL)
    );

  RETURN jsonb_build_object(
    'completionId', v_completion_id,
    'commentId', v_comment_id,
    'isCompleted', v_is_completed,
    'timestamp', v_now,
    'commentText', v_clean_comment
  );
END;
$$;

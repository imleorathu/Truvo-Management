-- Migration 0020: Per-assignee individual task completion tracking on task_assignments
-- Preserves all existing task_assignments rows, task IDs, and historical completion records.

ALTER TABLE public.task_assignments
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'in_progress', 'completed')),
  ADD COLUMN IF NOT EXISTS started_at timestamptz,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS completion_comment text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_task_assignments_task_status
  ON public.task_assignments (organization_id, task_id, status);

-- Backfill existing assignments belonging to already-completed tasks
UPDATE public.task_assignments ta
SET
  status = 'completed',
  completed_at = COALESCE(ta.completed_at, t.completed_at, t.updated_at, now()),
  updated_at = now()
FROM public.tasks t
WHERE ta.task_id = t.id
  AND t.status = 'completed'
  AND ta.status <> 'completed';

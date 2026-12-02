-- TRUVO Agency OS — Migration 0015: Performance Composite Indexes
-- Adds evidence-based composite indexes for hot filter/sort/join paths across
-- Clients, Projects, Tasks, Finance, Attendance, Work Logs, and Activity Logs.
-- Strictly additive & idempotent (IF NOT EXISTS).

CREATE INDEX IF NOT EXISTS idx_clients_org_created
  ON public.clients (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_client_contacts_client_created
  ON public.client_contacts (client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_client_services_client_created
  ON public.client_services (client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_client_services_org_status
  ON public.client_services (organization_id, status);

CREATE INDEX IF NOT EXISTS idx_client_communications_client_occurred
  ON public.client_communications (client_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_projects_org_archived_created
  ON public.projects (organization_id, archived, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_projects_client_created
  ON public.projects (client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tasks_org_created
  ON public.tasks (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tasks_org_assignee_status
  ON public.tasks (organization_id, assignee_id, status);

CREATE INDEX IF NOT EXISTS idx_task_checklists_org_task_pos
  ON public.task_checklists (organization_id, task_id, position);

CREATE INDEX IF NOT EXISTS idx_invoices_org_created
  ON public.invoices (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_invoices_client_created
  ON public.invoices (client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payments_org_created
  ON public.payments (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_expenses_org_project
  ON public.expenses (organization_id, project_id);

CREATE INDEX IF NOT EXISTS idx_project_files_client_created
  ON public.project_files (client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activity_logs_org_entity_created
  ON public.activity_logs (organization_id, entity_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activity_logs_org_created
  ON public.activity_logs (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_milestones_org_project
  ON public.milestones (organization_id, project_id);

CREATE INDEX IF NOT EXISTS idx_creative_approvals_org_created
  ON public.creative_approvals (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_leave_requests_org_status_end
  ON public.leave_requests (organization_id, status, end_date);

CREATE INDEX IF NOT EXISTS idx_comments_org_entity_created
  ON public.comments (organization_id, entity_type, entity_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_memberships_org_user
  ON public.memberships (organization_id, user_id);

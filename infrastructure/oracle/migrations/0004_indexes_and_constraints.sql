-- Migration 0004: Performance & Foreign-Key Indexes (Oracle Autonomous Database)
-- Indexing FK columns prevents child table locks during parent DML and accelerates tenant-scoped queries.

CREATE INDEX idx_user_sessions_user ON user_sessions (user_id, revoked_at, expires_at);
CREATE INDEX idx_pwd_reset_user ON password_reset_tokens (user_id, expires_at);

CREATE INDEX idx_departments_org ON departments (organization_id);
CREATE INDEX idx_memberships_user ON memberships (user_id, status);
CREATE INDEX idx_memberships_org_role ON memberships (organization_id, role);
CREATE INDEX idx_clients_org_status ON clients (organization_id, status);
CREATE INDEX idx_client_users_user ON client_users (user_id, organization_id);
CREATE INDEX idx_invites_org_email ON workspace_invites (organization_id, email, status);

CREATE INDEX idx_projects_org_status ON projects (organization_id, status, due_date);
CREATE INDEX idx_projects_client ON projects (client_id);
CREATE INDEX idx_project_members_user ON project_members (user_id, organization_id);
CREATE INDEX idx_milestones_project ON milestones (project_id, due_date);

CREATE INDEX idx_tasks_org_status ON tasks (organization_id, status, priority);
CREATE INDEX idx_tasks_project ON tasks (project_id, status, position);
CREATE INDEX idx_tasks_assignee ON tasks (assignee_id, status, due_date);
CREATE INDEX idx_task_checklists_task ON task_checklists (task_id, position);

CREATE INDEX idx_attendance_org_date ON attendance_records (organization_id, work_date);
CREATE INDEX idx_attendance_user_date ON attendance_records (user_id, work_date);
CREATE INDEX idx_leave_org_status ON leave_requests (organization_id, status, start_date);

CREATE INDEX idx_time_entries_org_user ON time_entries (organization_id, user_id, started_at);
CREATE INDEX idx_time_entries_project ON time_entries (project_id, started_at);
CREATE INDEX idx_time_entries_task ON time_entries (task_id);

CREATE INDEX idx_project_files_org_proj ON project_files (organization_id, project_id, created_at);
CREATE INDEX idx_notifications_user_read ON notifications (user_id, is_read, created_at);
CREATE INDEX idx_comments_entity ON comments (organization_id, entity_type, entity_id, created_at);
CREATE INDEX idx_activity_logs_org_time ON activity_logs (organization_id, created_at);
CREATE INDEX idx_invoices_org_status ON invoices (organization_id, status, due_date);
CREATE INDEX idx_expenses_org_date ON expenses (organization_id, expense_date);

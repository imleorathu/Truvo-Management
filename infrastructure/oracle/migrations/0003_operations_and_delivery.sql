-- Migration 0003: Projects, Tasks, Attendance, Work Logs, Creative, Finance, Files & Governance
-- Target: Oracle Autonomous AI Database (Transaction Processing)

CREATE TABLE projects (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  client_id VARCHAR2(36),
  department_id VARCHAR2(36),
  lead_id VARCHAR2(36),
  name VARCHAR2(255) NOT NULL,
  code VARCHAR2(64),
  description CLOB,
  status VARCHAR2(32) DEFAULT 'active' NOT NULL,
  priority VARCHAR2(32) DEFAULT 'medium' NOT NULL,
  budget NUMBER(14, 2) DEFAULT 0 NOT NULL,
  spent NUMBER(14, 2) DEFAULT 0 NOT NULL,
  progress NUMBER(5, 2) DEFAULT 0 NOT NULL,
  start_date DATE,
  due_date DATE,
  client_visible NUMBER(1) DEFAULT 0 NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_projects PRIMARY KEY (id),
  CONSTRAINT ck_projects_client_visible CHECK (client_visible IN (0, 1)),
  CONSTRAINT fk_projects_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_projects_client FOREIGN KEY (client_id) REFERENCES clients (id) ON DELETE SET NULL,
  CONSTRAINT fk_projects_dept FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE SET NULL,
  CONSTRAINT fk_projects_lead FOREIGN KEY (lead_id) REFERENCES profiles (id) ON DELETE SET NULL
);

CREATE TABLE project_members (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  project_id VARCHAR2(36) NOT NULL,
  user_id VARCHAR2(36) NOT NULL,
  project_role VARCHAR2(64) DEFAULT 'contributor' NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_project_members PRIMARY KEY (id),
  CONSTRAINT uq_project_members_pair UNIQUE (project_id, user_id),
  CONSTRAINT fk_project_members_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_project_members_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT fk_project_members_user FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE TABLE project_templates (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  name VARCHAR2(255) NOT NULL,
  description CLOB,
  template_data CLOB DEFAULT '{}' NOT NULL,
  created_by VARCHAR2(36),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_project_templates PRIMARY KEY (id),
  CONSTRAINT ck_project_templates_json CHECK (template_data IS JSON),
  CONSTRAINT fk_project_templates_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE milestones (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  project_id VARCHAR2(36) NOT NULL,
  title VARCHAR2(255) NOT NULL,
  description CLOB,
  status VARCHAR2(32) DEFAULT 'planned' NOT NULL,
  due_date DATE,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_milestones PRIMARY KEY (id),
  CONSTRAINT fk_milestones_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_milestones_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE
);

CREATE TABLE tasks (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  project_id VARCHAR2(36),
  milestone_id VARCHAR2(36),
  assignee_id VARCHAR2(36),
  reporter_id VARCHAR2(36),
  parent_task_id VARCHAR2(36),
  title VARCHAR2(255) NOT NULL,
  description CLOB,
  status VARCHAR2(32) DEFAULT 'todo' NOT NULL,
  priority VARCHAR2(32) DEFAULT 'medium' NOT NULL,
  estimated_hours NUMBER(8, 2),
  position NUMBER(10) DEFAULT 0 NOT NULL,
  tags CLOB DEFAULT '[]' NOT NULL,
  due_date DATE,
  completed_at TIMESTAMP WITH TIME ZONE,
  client_visible NUMBER(1) DEFAULT 0 NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_tasks PRIMARY KEY (id),
  CONSTRAINT ck_tasks_tags_json CHECK (tags IS JSON),
  CONSTRAINT ck_tasks_client_visible CHECK (client_visible IN (0, 1)),
  CONSTRAINT fk_tasks_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_tasks_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT fk_tasks_milestone FOREIGN KEY (milestone_id) REFERENCES milestones (id) ON DELETE SET NULL,
  CONSTRAINT fk_tasks_assignee FOREIGN KEY (assignee_id) REFERENCES profiles (id) ON DELETE SET NULL,
  CONSTRAINT fk_tasks_reporter FOREIGN KEY (reporter_id) REFERENCES profiles (id) ON DELETE SET NULL,
  CONSTRAINT fk_tasks_parent FOREIGN KEY (parent_task_id) REFERENCES tasks (id) ON DELETE SET NULL
);

CREATE TABLE task_checklists (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  task_id VARCHAR2(36) NOT NULL,
  title VARCHAR2(255) NOT NULL,
  is_completed NUMBER(1) DEFAULT 0 NOT NULL,
  position NUMBER(10) DEFAULT 0 NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_task_checklists PRIMARY KEY (id),
  CONSTRAINT ck_task_checklists_done CHECK (is_completed IN (0, 1)),
  CONSTRAINT fk_task_checklists_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_task_checklists_task FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE
);

CREATE TABLE attendance_records (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  user_id VARCHAR2(36) NOT NULL,
  work_date DATE NOT NULL,
  check_in_at TIMESTAMP WITH TIME ZONE,
  check_out_at TIMESTAMP WITH TIME ZONE,
  status VARCHAR2(32) DEFAULT 'present' NOT NULL,
  work_mode VARCHAR2(32) DEFAULT 'office' NOT NULL,
  total_minutes NUMBER(10) DEFAULT 0 NOT NULL,
  notes VARCHAR2(1000),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_attendance_records PRIMARY KEY (id),
  CONSTRAINT uq_attendance_org_user_date UNIQUE (organization_id, user_id, work_date),
  CONSTRAINT fk_attendance_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_attendance_user FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE TABLE leave_requests (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  user_id VARCHAR2(36) NOT NULL,
  leave_type VARCHAR2(32) DEFAULT 'annual' NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR2(32) DEFAULT 'pending' NOT NULL,
  reason CLOB,
  reviewed_by VARCHAR2(36),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_leave_requests PRIMARY KEY (id),
  CONSTRAINT fk_leave_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_leave_user FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE,
  CONSTRAINT fk_leave_reviewer FOREIGN KEY (reviewed_by) REFERENCES profiles (id) ON DELETE SET NULL
);

CREATE TABLE time_entries (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  project_id VARCHAR2(36),
  task_id VARCHAR2(36),
  user_id VARCHAR2(36) NOT NULL,
  description VARCHAR2(1000),
  started_at TIMESTAMP WITH TIME ZONE NOT NULL,
  ended_at TIMESTAMP WITH TIME ZONE,
  duration_minutes NUMBER(10) DEFAULT 0 NOT NULL,
  billable NUMBER(1) DEFAULT 1 NOT NULL,
  hourly_rate NUMBER(12, 2),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_time_entries PRIMARY KEY (id),
  CONSTRAINT ck_time_entries_billable CHECK (billable IN (0, 1)),
  CONSTRAINT fk_time_entries_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_time_entries_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE SET NULL,
  CONSTRAINT fk_time_entries_task FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE SET NULL,
  CONSTRAINT fk_time_entries_user FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE TABLE project_files (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  project_id VARCHAR2(36),
  task_id VARCHAR2(36),
  uploaded_by VARCHAR2(36),
  file_name VARCHAR2(255) NOT NULL,
  mime_type VARCHAR2(160) NOT NULL,
  file_size_bytes NUMBER(19) NOT NULL,
  storage_bucket VARCHAR2(128) DEFAULT 'truvo-assets' NOT NULL,
  storage_object_key VARCHAR2(1000) NOT NULL,
  sha256_checksum VARCHAR2(64),
  client_visible NUMBER(1) DEFAULT 0 NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_project_files PRIMARY KEY (id),
  CONSTRAINT ck_project_files_visible CHECK (client_visible IN (0, 1)),
  CONSTRAINT fk_project_files_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_project_files_proj FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT fk_project_files_task FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE SET NULL,
  CONSTRAINT fk_project_files_uploader FOREIGN KEY (uploaded_by) REFERENCES profiles (id) ON DELETE SET NULL
);

CREATE TABLE campaigns (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  client_id VARCHAR2(36),
  project_id VARCHAR2(36),
  name VARCHAR2(255) NOT NULL,
  channel VARCHAR2(64),
  status VARCHAR2(32) DEFAULT 'draft' NOT NULL,
  budget NUMBER(14, 2) DEFAULT 0 NOT NULL,
  start_date DATE,
  end_date DATE,
  metrics CLOB DEFAULT '{}' NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_campaigns PRIMARY KEY (id),
  CONSTRAINT ck_campaigns_metrics_json CHECK (metrics IS JSON),
  CONSTRAINT fk_campaigns_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE calendar_events (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  project_id VARCHAR2(36),
  created_by VARCHAR2(36),
  title VARCHAR2(255) NOT NULL,
  event_type VARCHAR2(64) DEFAULT 'meeting' NOT NULL,
  starts_at TIMESTAMP WITH TIME ZONE NOT NULL,
  ends_at TIMESTAMP WITH TIME ZONE,
  description CLOB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_calendar_events PRIMARY KEY (id),
  CONSTRAINT fk_calendar_events_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE content_items (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  project_id VARCHAR2(36),
  campaign_id VARCHAR2(36),
  title VARCHAR2(255) NOT NULL,
  platform VARCHAR2(64),
  status VARCHAR2(32) DEFAULT 'draft' NOT NULL,
  publish_at TIMESTAMP WITH TIME ZONE,
  body CLOB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_content_items PRIMARY KEY (id),
  CONSTRAINT fk_content_items_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE creative_assets (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  project_id VARCHAR2(36),
  file_id VARCHAR2(36),
  title VARCHAR2(255) NOT NULL,
  asset_type VARCHAR2(64),
  status VARCHAR2(32) DEFAULT 'draft' NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_creative_assets PRIMARY KEY (id),
  CONSTRAINT fk_creative_assets_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE creative_approvals (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  project_id VARCHAR2(36),
  asset_id VARCHAR2(36),
  status VARCHAR2(32) DEFAULT 'pending' NOT NULL,
  requested_by VARCHAR2(36),
  reviewed_by VARCHAR2(36),
  feedback CLOB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_creative_approvals PRIMARY KEY (id),
  CONSTRAINT fk_creative_approvals_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE approval_revisions (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  approval_id VARCHAR2(36) NOT NULL,
  version_number NUMBER(5) DEFAULT 1 NOT NULL,
  notes CLOB,
  created_by VARCHAR2(36),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_approval_revisions PRIMARY KEY (id),
  CONSTRAINT fk_approval_rev_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_approval_rev_approval FOREIGN KEY (approval_id) REFERENCES creative_approvals (id) ON DELETE CASCADE
);

CREATE TABLE invoices (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  client_id VARCHAR2(36),
  project_id VARCHAR2(36),
  invoice_number VARCHAR2(64) NOT NULL,
  status VARCHAR2(32) DEFAULT 'draft' NOT NULL,
  currency VARCHAR2(16) DEFAULT 'USD' NOT NULL,
  total_amount NUMBER(14, 2) DEFAULT 0 NOT NULL,
  issue_date DATE,
  due_date DATE,
  paid_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_invoices PRIMARY KEY (id),
  CONSTRAINT uq_invoices_org_number UNIQUE (organization_id, invoice_number),
  CONSTRAINT fk_invoices_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE invoice_items (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  invoice_id VARCHAR2(36) NOT NULL,
  description VARCHAR2(500) NOT NULL,
  quantity NUMBER(10, 2) DEFAULT 1 NOT NULL,
  unit_price NUMBER(14, 2) DEFAULT 0 NOT NULL,
  line_total NUMBER(14, 2) DEFAULT 0 NOT NULL,
  CONSTRAINT pk_invoice_items PRIMARY KEY (id),
  CONSTRAINT fk_invoice_items_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_invoice_items_inv FOREIGN KEY (invoice_id) REFERENCES invoices (id) ON DELETE CASCADE
);

CREATE TABLE payments (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  invoice_id VARCHAR2(36) NOT NULL,
  amount NUMBER(14, 2) NOT NULL,
  payment_method VARCHAR2(64),
  reference VARCHAR2(160),
  paid_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_payments PRIMARY KEY (id),
  CONSTRAINT fk_payments_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_payments_inv FOREIGN KEY (invoice_id) REFERENCES invoices (id) ON DELETE CASCADE
);

CREATE TABLE expenses (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  project_id VARCHAR2(36),
  user_id VARCHAR2(36),
  category VARCHAR2(64),
  description VARCHAR2(500) NOT NULL,
  amount NUMBER(14, 2) NOT NULL,
  expense_date DATE NOT NULL,
  status VARCHAR2(32) DEFAULT 'recorded' NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_expenses PRIMARY KEY (id),
  CONSTRAINT fk_expenses_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE automations (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  name VARCHAR2(255) NOT NULL,
  trigger_event VARCHAR2(128) NOT NULL,
  action_config CLOB DEFAULT '{}' NOT NULL,
  is_enabled NUMBER(1) DEFAULT 1 NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_automations PRIMARY KEY (id),
  CONSTRAINT ck_automations_json CHECK (action_config IS JSON),
  CONSTRAINT ck_automations_enabled CHECK (is_enabled IN (0, 1)),
  CONSTRAINT fk_automations_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE automation_runs (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  automation_id VARCHAR2(36) NOT NULL,
  status VARCHAR2(32) NOT NULL,
  payload CLOB DEFAULT '{}' NOT NULL,
  executed_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_automation_runs PRIMARY KEY (id),
  CONSTRAINT ck_automation_runs_json CHECK (payload IS JSON),
  CONSTRAINT fk_automation_runs_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_automation_runs_auto FOREIGN KEY (automation_id) REFERENCES automations (id) ON DELETE CASCADE
);

CREATE TABLE notifications (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  user_id VARCHAR2(36) NOT NULL,
  title VARCHAR2(255) NOT NULL,
  body VARCHAR2(1000),
  link_url VARCHAR2(500),
  is_read NUMBER(1) DEFAULT 0 NOT NULL,
  read_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_notifications PRIMARY KEY (id),
  CONSTRAINT ck_notifications_read CHECK (is_read IN (0, 1)),
  CONSTRAINT fk_notifications_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE TABLE comments (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  entity_type VARCHAR2(64) NOT NULL,
  entity_id VARCHAR2(36) NOT NULL,
  author_id VARCHAR2(36) NOT NULL,
  body CLOB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_comments PRIMARY KEY (id),
  CONSTRAINT fk_comments_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_comments_author FOREIGN KEY (author_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE TABLE activity_logs (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  actor_id VARCHAR2(36),
  action VARCHAR2(128) NOT NULL,
  entity_type VARCHAR2(64) NOT NULL,
  entity_id VARCHAR2(36),
  metadata CLOB DEFAULT '{}' NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_activity_logs PRIMARY KEY (id),
  CONSTRAINT ck_activity_logs_json CHECK (metadata IS JSON),
  CONSTRAINT fk_activity_logs_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE knowledge_articles (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  author_id VARCHAR2(36),
  title VARCHAR2(255) NOT NULL,
  category VARCHAR2(120),
  body CLOB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_knowledge_articles PRIMARY KEY (id),
  CONSTRAINT fk_knowledge_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE ai_conversations (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  user_id VARCHAR2(36) NOT NULL,
  title VARCHAR2(255),
  messages CLOB DEFAULT '[]' NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_ai_conversations PRIMARY KEY (id),
  CONSTRAINT ck_ai_conversations_json CHECK (messages IS JSON),
  CONSTRAINT fk_ai_conversations_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE integrations (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  provider VARCHAR2(64) NOT NULL,
  status VARCHAR2(32) DEFAULT 'disconnected' NOT NULL,
  config CLOB DEFAULT '{}' NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_integrations PRIMARY KEY (id),
  CONSTRAINT uq_integrations_org_provider UNIQUE (organization_id, provider),
  CONSTRAINT ck_integrations_json CHECK (config IS JSON),
  CONSTRAINT fk_integrations_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE client_requests (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  client_id VARCHAR2(36) NOT NULL,
  submitted_by VARCHAR2(36),
  title VARCHAR2(255) NOT NULL,
  description CLOB,
  status VARCHAR2(32) DEFAULT 'open' NOT NULL,
  priority VARCHAR2(32) DEFAULT 'medium' NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_client_requests PRIMARY KEY (id),
  CONSTRAINT fk_client_requests_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_client_requests_client FOREIGN KEY (client_id) REFERENCES clients (id) ON DELETE CASCADE
);

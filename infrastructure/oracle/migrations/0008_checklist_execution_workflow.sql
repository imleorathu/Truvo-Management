-- Oracle Autonomous Database Migration 0008: My Works Checklist Execution & Progress Tracking
-- Adds completion metadata on tasks, per-assignee checklist completions, and immutable comment history.

ALTER TABLE tasks ADD (
  completed_at TIMESTAMP WITH TIME ZONE,
  completed_by VARCHAR2(36) REFERENCES profiles(id) ON DELETE SET NULL
);

ALTER TABLE task_checklists ADD (
  created_by VARCHAR2(36) REFERENCES profiles(id) ON DELETE SET NULL
);

CREATE TABLE task_checklist_completions (
  id VARCHAR2(36) DEFAULT SYS_GUID() PRIMARY KEY,
  organization_id VARCHAR2(36) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  checklist_item_id VARCHAR2(36) NOT NULL REFERENCES task_checklists(id) ON DELETE CASCADE,
  task_id VARCHAR2(36) NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  assigned_user_id VARCHAR2(36) NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  is_completed NUMBER(1) DEFAULT 0 NOT NULL CHECK (is_completed IN (0, 1)),
  completed_by VARCHAR2(36) REFERENCES profiles(id) ON DELETE SET NULL,
  completed_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT uq_chk_comp_item_user UNIQUE (checklist_item_id, assigned_user_id)
);

CREATE INDEX idx_chk_comp_task_user
  ON task_checklist_completions (task_id, assigned_user_id);

CREATE INDEX idx_chk_comp_org_user
  ON task_checklist_completions (organization_id, assigned_user_id);

CREATE TABLE task_checklist_comments (
  id VARCHAR2(36) DEFAULT SYS_GUID() PRIMARY KEY,
  organization_id VARCHAR2(36) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  checklist_item_id VARCHAR2(36) NOT NULL REFERENCES task_checklists(id) ON DELETE CASCADE,
  task_id VARCHAR2(36) NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  assigned_user_id VARCHAR2(36) NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  author_user_id VARCHAR2(36) NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  action_type VARCHAR2(20) DEFAULT 'completed' NOT NULL CHECK (action_type IN ('completed', 'reopened', 'comment')),
  comment_text CLOB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL
);

CREATE INDEX idx_chk_comm_item_user
  ON task_checklist_comments (checklist_item_id, assigned_user_id, created_at);

CREATE INDEX idx_chk_comm_task
  ON task_checklist_comments (task_id, created_at);

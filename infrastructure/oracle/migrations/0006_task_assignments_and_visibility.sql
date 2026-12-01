-- Migration 0006: Normalized task_assignments Table & Visibility Index (Oracle Autonomous DB)
-- Note: uq_task_assignments_pair already indexes (task_id, assigned_user_id) in Oracle.

CREATE TABLE task_assignments (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  task_id VARCHAR2(36) NOT NULL,
  assigned_user_id VARCHAR2(36) NOT NULL,
  assigned_by_user_id VARCHAR2(36),
  assigned_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_task_assignments PRIMARY KEY (id),
  CONSTRAINT uq_task_assignments_pair UNIQUE (task_id, assigned_user_id),
  CONSTRAINT fk_task_assign_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_task_assign_task FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE,
  CONSTRAINT fk_task_assign_user FOREIGN KEY (assigned_user_id) REFERENCES profiles (id) ON DELETE CASCADE,
  CONSTRAINT fk_task_assign_by FOREIGN KEY (assigned_by_user_id) REFERENCES profiles (id) ON DELETE SET NULL
);

CREATE INDEX idx_task_assignments_org_user ON task_assignments (organization_id, assigned_user_id, task_id);

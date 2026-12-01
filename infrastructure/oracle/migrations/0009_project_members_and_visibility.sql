-- Oracle Autonomous Database Migration 0009: Project Members Metadata & Visibility Indexes

ALTER TABLE project_members ADD (
  added_by VARCHAR2(36) REFERENCES profiles(id) ON DELETE SET NULL,
  status VARCHAR2(20) DEFAULT 'active' NOT NULL
);

CREATE INDEX idx_project_members_org_user
  ON project_members (organization_id, user_id, project_id);

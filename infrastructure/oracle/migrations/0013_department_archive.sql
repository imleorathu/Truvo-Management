-- Keep archived department IDs and historical project/invitation references intact.
ALTER TABLE departments ADD (
  archived_at TIMESTAMP WITH TIME ZONE,
  archived_by VARCHAR2(36),
  archived_members CLOB,
  CONSTRAINT ck_departments_archive_json CHECK (archived_members IS JSON),
  CONSTRAINT fk_departments_archived_by FOREIGN KEY (archived_by) REFERENCES profiles(id) ON DELETE SET NULL
);
CREATE INDEX idx_departments_live ON departments(organization_id, archived_at);

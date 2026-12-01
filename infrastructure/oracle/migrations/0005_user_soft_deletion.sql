-- Migration 0005: Safe User Soft Deletion Columns (Oracle Autonomous Database)

ALTER TABLE profiles ADD (
  deleted_at TIMESTAMP WITH TIME ZONE,
  deleted_by VARCHAR2(36),
  deletion_reason VARCHAR2(1000)
);

CREATE INDEX idx_profiles_deleted_at ON profiles (deleted_at);

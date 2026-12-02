-- TRUVO Agency OS — Oracle Migration 0012: Isolation & RBAC Composite Indexes
-- Supports tenant-scoped client isolation and project/file membership EXISTS predicates without full table scans.

DECLARE
  PROCEDURE safe_idx(p_sql VARCHAR2) IS
  BEGIN
    EXECUTE IMMEDIATE p_sql;
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLCODE NOT IN (-955, -1408, -942) THEN
        RAISE;
      END IF;
  END;
BEGIN
  safe_idx('CREATE INDEX idx_project_files_org_uploader ON project_files (organization_id, uploaded_by, created_at DESC)');
  safe_idx('CREATE INDEX idx_project_files_org_project ON project_files (organization_id, project_id, created_at DESC)');
  safe_idx('CREATE INDEX idx_client_users_org_user ON client_users (organization_id, user_id, client_id)');
  safe_idx('CREATE INDEX idx_project_members_org_proj_user ON project_members (organization_id, project_id, user_id)');
END;
/

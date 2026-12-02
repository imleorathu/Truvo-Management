-- TRUVO Agency OS — Oracle Migration 0011: Performance Composite Indexes
-- Adds composite B-Tree indexes for hot tenant-scoped filter/sort/join paths.
-- Safe to re-run: ignores ORA-00955 (name already used) and ORA-01408 (column list already indexed).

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
  safe_idx('CREATE INDEX idx_clients_org_created ON clients (organization_id, created_at DESC)');
  safe_idx('CREATE INDEX idx_client_contacts_client ON client_contacts (client_id, created_at DESC)');
  safe_idx('CREATE INDEX idx_client_services_client ON client_services (client_id, created_at DESC)');
  safe_idx('CREATE INDEX idx_client_comms_client ON client_communications (client_id, occurred_at DESC)');
  safe_idx('CREATE INDEX idx_projects_org_updated ON projects (organization_id, updated_at DESC)');
  safe_idx('CREATE INDEX idx_projects_client ON projects (client_id, created_at DESC)');
  safe_idx('CREATE INDEX idx_tasks_org_assignee_status ON tasks (organization_id, assignee_id, status)');
  safe_idx('CREATE INDEX idx_tasks_org_project ON tasks (organization_id, project_id, updated_at DESC)');
  safe_idx('CREATE INDEX idx_invoices_org_created ON invoices (organization_id, created_at DESC)');
  safe_idx('CREATE INDEX idx_invoices_client ON invoices (client_id, created_at DESC)');
  safe_idx('CREATE INDEX idx_expenses_org_project ON expenses (organization_id, project_id)');
  safe_idx('CREATE INDEX idx_payments_org_created ON payments (organization_id, created_at DESC)');
  safe_idx('CREATE INDEX idx_activity_org_entity ON activity_logs (organization_id, entity_id, created_at DESC)');
  safe_idx('CREATE INDEX idx_activity_org_created ON activity_logs (organization_id, created_at DESC)');
  safe_idx('CREATE INDEX idx_files_client_created ON project_files (client_id, created_at DESC)');
  safe_idx('CREATE INDEX idx_memberships_org_user ON memberships (organization_id, user_id)');
END;
/

-- Additive extension of memberships.department_id; no duplicate relationship table.
ALTER TABLE departments ADD (
  status VARCHAR2(16) DEFAULT 'active' NOT NULL,
  created_by VARCHAR2(36),
  CONSTRAINT ck_departments_status CHECK (status IN ('active', 'inactive')),
  CONSTRAINT fk_departments_created_by FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL
);
ALTER TABLE memberships ADD (
  department_joined_at TIMESTAMP WITH TIME ZONE,
  department_added_by VARCHAR2(36),
  CONSTRAINT fk_memberships_dept_actor FOREIGN KEY (department_added_by) REFERENCES profiles(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX uq_departments_org_name ON departments(organization_id, LOWER(TRIM(name)));
ALTER TABLE memberships DROP CONSTRAINT ck_memberships_role;
ALTER TABLE memberships ADD CONSTRAINT ck_memberships_role CHECK (role IN ('owner','admin','manager','project_manager','department_manager','account_manager','finance_manager','member','team_member','freelancer','client'));
-- Enforce tenant integrity on assignments; existing cross-tenant data must be corrected before applying.
ALTER TABLE departments ADD CONSTRAINT uq_departments_org_id UNIQUE (organization_id, id);
ALTER TABLE memberships ADD CONSTRAINT fk_memberships_dept_tenant FOREIGN KEY (organization_id, department_id) REFERENCES departments(organization_id, id);

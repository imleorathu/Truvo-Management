-- Migration 0002: Core Authentication, Profiles, Organizations, Departments, Memberships & Clients
-- Target: Oracle Autonomous AI Database (Transaction Processing)

CREATE TABLE auth_users (
  id VARCHAR2(36) NOT NULL,
  email VARCHAR2(320) NOT NULL,
  password_hash VARCHAR2(512) NOT NULL,
  is_active NUMBER(1) DEFAULT 1 NOT NULL,
  email_verified NUMBER(1) DEFAULT 0 NOT NULL,
  must_reset_password NUMBER(1) DEFAULT 0 NOT NULL,
  failed_login_attempts NUMBER(5) DEFAULT 0 NOT NULL,
  locked_until TIMESTAMP WITH TIME ZONE,
  last_login_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_auth_users PRIMARY KEY (id),
  CONSTRAINT uq_auth_users_email UNIQUE (email),
  CONSTRAINT ck_auth_users_active CHECK (is_active IN (0, 1)),
  CONSTRAINT ck_auth_users_verified CHECK (email_verified IN (0, 1)),
  CONSTRAINT ck_auth_users_reset CHECK (must_reset_password IN (0, 1))
);

CREATE TABLE organizations (
  id VARCHAR2(36) NOT NULL,
  name VARCHAR2(255) NOT NULL,
  slug VARCHAR2(120) NOT NULL,
  logo_url VARCHAR2(1000),
  currency VARCHAR2(16) DEFAULT 'USD' NOT NULL,
  timezone VARCHAR2(64) DEFAULT 'UTC' NOT NULL,
  settings CLOB DEFAULT '{}' NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_organizations PRIMARY KEY (id),
  CONSTRAINT uq_organizations_slug UNIQUE (slug),
  CONSTRAINT ck_organizations_settings_json CHECK (settings IS JSON)
);

CREATE TABLE profiles (
  id VARCHAR2(36) NOT NULL,
  email VARCHAR2(320) NOT NULL,
  full_name VARCHAR2(255),
  avatar_url VARCHAR2(1000),
  job_title VARCHAR2(160),
  phone VARCHAR2(64),
  timezone VARCHAR2(64) DEFAULT 'UTC' NOT NULL,
  hourly_rate NUMBER(12, 2),
  weekly_capacity_hours NUMBER(5, 2) DEFAULT 40 NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_profiles PRIMARY KEY (id),
  CONSTRAINT fk_profiles_auth_user FOREIGN KEY (id) REFERENCES auth_users (id) ON DELETE CASCADE
);

CREATE TABLE user_sessions (
  id VARCHAR2(36) NOT NULL,
  user_id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36),
  token_hash VARCHAR2(64) NOT NULL,
  csrf_token_hash VARCHAR2(64) NOT NULL,
  ip_address VARCHAR2(64),
  user_agent VARCHAR2(512),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  revoked_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_user_sessions PRIMARY KEY (id),
  CONSTRAINT uq_user_sessions_token UNIQUE (token_hash),
  CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES auth_users (id) ON DELETE CASCADE,
  CONSTRAINT fk_user_sessions_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE SET NULL
);

CREATE TABLE password_reset_tokens (
  id VARCHAR2(36) NOT NULL,
  user_id VARCHAR2(36) NOT NULL,
  token_hash VARCHAR2(64) NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  used_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_password_reset_tokens PRIMARY KEY (id),
  CONSTRAINT uq_password_reset_token UNIQUE (token_hash),
  CONSTRAINT fk_pwd_reset_user FOREIGN KEY (user_id) REFERENCES auth_users (id) ON DELETE CASCADE
);

CREATE TABLE departments (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  name VARCHAR2(160) NOT NULL,
  slug VARCHAR2(120) NOT NULL,
  color VARCHAR2(32) DEFAULT '#FA3002' NOT NULL,
  description VARCHAR2(1000),
  lead_user_id VARCHAR2(36),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_departments PRIMARY KEY (id),
  CONSTRAINT uq_departments_org_slug UNIQUE (organization_id, slug),
  CONSTRAINT fk_departments_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_departments_lead FOREIGN KEY (lead_user_id) REFERENCES profiles (id) ON DELETE SET NULL
);

CREATE TABLE memberships (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  user_id VARCHAR2(36) NOT NULL,
  department_id VARCHAR2(36),
  role VARCHAR2(32) DEFAULT 'member' NOT NULL,
  status VARCHAR2(32) DEFAULT 'active' NOT NULL,
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_memberships PRIMARY KEY (id),
  CONSTRAINT uq_memberships_org_user UNIQUE (organization_id, user_id),
  CONSTRAINT ck_memberships_role CHECK (role IN ('owner', 'admin', 'manager', 'member', 'client')),
  CONSTRAINT ck_memberships_status CHECK (status IN ('active', 'invited', 'suspended')),
  CONSTRAINT fk_memberships_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_memberships_user FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE,
  CONSTRAINT fk_memberships_dept FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE SET NULL
);

CREATE TABLE clients (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  name VARCHAR2(255) NOT NULL,
  company_name VARCHAR2(255),
  email VARCHAR2(320),
  phone VARCHAR2(64),
  website VARCHAR2(500),
  industry VARCHAR2(120),
  status VARCHAR2(32) DEFAULT 'active' NOT NULL,
  monthly_retainer NUMBER(14, 2) DEFAULT 0 NOT NULL,
  notes CLOB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_clients PRIMARY KEY (id),
  CONSTRAINT fk_clients_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE
);

CREATE TABLE client_users (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  client_id VARCHAR2(36) NOT NULL,
  user_id VARCHAR2(36) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_client_users PRIMARY KEY (id),
  CONSTRAINT uq_client_users_pair UNIQUE (client_id, user_id),
  CONSTRAINT fk_client_users_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_client_users_client FOREIGN KEY (client_id) REFERENCES clients (id) ON DELETE CASCADE,
  CONSTRAINT fk_client_users_user FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE
);

CREATE TABLE client_contacts (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  client_id VARCHAR2(36) NOT NULL,
  full_name VARCHAR2(255) NOT NULL,
  email VARCHAR2(320),
  phone VARCHAR2(64),
  role_title VARCHAR2(160),
  is_primary NUMBER(1) DEFAULT 0 NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_client_contacts PRIMARY KEY (id),
  CONSTRAINT ck_client_contacts_primary CHECK (is_primary IN (0, 1)),
  CONSTRAINT fk_client_contacts_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_client_contacts_client FOREIGN KEY (client_id) REFERENCES clients (id) ON DELETE CASCADE
);

CREATE TABLE client_services (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  client_id VARCHAR2(36) NOT NULL,
  name VARCHAR2(255) NOT NULL,
  billing_cycle VARCHAR2(32) DEFAULT 'monthly' NOT NULL,
  amount NUMBER(14, 2) DEFAULT 0 NOT NULL,
  status VARCHAR2(32) DEFAULT 'active' NOT NULL,
  start_date DATE,
  end_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_client_services PRIMARY KEY (id),
  CONSTRAINT fk_client_services_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_client_services_client FOREIGN KEY (client_id) REFERENCES clients (id) ON DELETE CASCADE
);

CREATE TABLE client_communications (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  client_id VARCHAR2(36) NOT NULL,
  author_id VARCHAR2(36),
  channel VARCHAR2(32) DEFAULT 'email' NOT NULL,
  subject VARCHAR2(255),
  summary CLOB,
  communicated_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_client_comms PRIMARY KEY (id),
  CONSTRAINT fk_client_comms_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_client_comms_client FOREIGN KEY (client_id) REFERENCES clients (id) ON DELETE CASCADE,
  CONSTRAINT fk_client_comms_author FOREIGN KEY (author_id) REFERENCES profiles (id) ON DELETE SET NULL
);

CREATE TABLE workspace_invites (
  id VARCHAR2(36) NOT NULL,
  organization_id VARCHAR2(36) NOT NULL,
  email VARCHAR2(320) NOT NULL,
  role VARCHAR2(32) DEFAULT 'member' NOT NULL,
  department_id VARCHAR2(36),
  client_id VARCHAR2(36),
  token VARCHAR2(128) NOT NULL,
  status VARCHAR2(32) DEFAULT 'pending' NOT NULL,
  invited_by VARCHAR2(36),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  accepted_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_workspace_invites PRIMARY KEY (id),
  CONSTRAINT uq_workspace_invites_token UNIQUE (token),
  CONSTRAINT ck_workspace_invites_role CHECK (role IN ('owner', 'admin', 'manager', 'member', 'client')),
  CONSTRAINT ck_workspace_invites_status CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  CONSTRAINT fk_invites_org FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
  CONSTRAINT fk_invites_dept FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE SET NULL,
  CONSTRAINT fk_invites_client FOREIGN KEY (client_id) REFERENCES clients (id) ON DELETE SET NULL,
  CONSTRAINT fk_invites_inviter FOREIGN KEY (invited_by) REFERENCES profiles (id) ON DELETE SET NULL
);

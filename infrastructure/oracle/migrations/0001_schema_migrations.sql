-- Migration 0001: Schema Migrations Tracking Table (Oracle Autonomous Database)
-- Forward-only versioned migration history

CREATE TABLE schema_migrations (
  version VARCHAR2(64) NOT NULL,
  name VARCHAR2(255) NOT NULL,
  checksum VARCHAR2(64) NOT NULL,
  applied_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_schema_migrations PRIMARY KEY (version)
);

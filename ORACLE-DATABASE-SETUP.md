# TRUVO Oracle database setup

The OCI tenancy `leorathu` has home region Singapore (`ap-singapore-1`). The existing application still uses Supabase and PostgreSQL. Creating an Autonomous Database does not migrate its schema, users, files or application queries.

## Provision the database

1. In the OCI console, select Singapore (the home region) and open **Oracle AI Database → Autonomous AI Database**.
2. Choose a compartment for TRUVO. Click **Create Autonomous AI Database**. Use a display name such as `truvo-prod` and a database name such as `TRUVOPRD`.
3. Select **Transaction Processing**, **Serverless** and **Always Free**. Verify that the form displays the Always Free label before submitting. Do not switch to a paid shape.
4. Set the ADMIN password in Oracle's form yourself. Do not put it in chat, GitHub or Vercel. Leave mTLS enabled. On this tenancy the Always Free form disables private endpoint access. Restrict access to allowed IPs once the backend VM has a stable egress IP; mTLS remains required.
5. After provisioning, record the database OCID, compartment OCID, service name and lifecycle state. Keep any downloaded wallet out of the repository. Later create an application database user with only the privileges its migration and runtime require.

Oracle documents a 20 GB storage limit and 20 simultaneous sessions for Always Free Autonomous Database. Production connection pooling must stay below that session limit. Always Free does not support manual Object Storage backups or point-in-time restore; a tested logical export and restore is required before migration or cutover.

## Current migration gate

The repository contains PostgreSQL migrations in `supabase/migrations/`. They use PostgreSQL-specific types, functions, triggers and row-level security. None are valid Oracle migration scripts. The backend and frontend still use Supabase Auth, PostgREST and Storage. Do not run the PostgreSQL SQL against Oracle or switch production traffic to the new database. First implement and test Oracle schema, tenant authorization, data transfer, auth transition and file migration against an isolated test environment.

## Access for deployment

The local workspace has no OCI CLI profile, and the browser automation could view tenancy details but could not operate the Oracle console. Configure local OCI CLI authentication using Oracle's official `oci setup config` workflow, or provide an accessible authenticated console session. The CLI config and private key belong outside this repository. Database credentials belong in the backend secret store, never in frontend variables.

References: [Oracle provisioning](https://docs.oracle.com/en-us/iaas/autonomous-database-serverless/doc/autonomous-provision.html), [Always Free limits](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), [Always Free backup restrictions](https://docs.oracle.com/en-us/iaas/autonomous-database-serverless/doc/autonomous-always-free.html).

## Console inspection on 2026-11-30

The Singapore root compartment showed no Autonomous AI Databases. The creation form was opened with Transaction Processing and Always Free selected, but no database was submitted. Oracle requires a new ADMIN password and confirmation on that form. The agent cannot enter or set that credential for the account owner in the browser. The database name, schema migration, connection, backup and application cutover remain unverified.

-- Owner reads are tenant-scoped and independent of creator/assignment/department.
-- SELECT only: do not alter any role's write policies or personal inbox/chat policies.
BEGIN;
-- Existing user-management audit readers expect this additive field.
ALTER TABLE public.activity_logs ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;
DO $$
DECLARE target text;
BEGIN
  FOREACH target IN ARRAY ARRAY[
    'memberships','workspace_invites','clients','client_users','client_contacts',
    'client_services','client_communications','client_requests','projects','project_members',
    'project_templates','milestones','tasks','task_assignments','task_checklists',
    'task_checklist_completions','task_checklist_comments','comments','campaigns',
    'calendar_events','creative_assets','creative_approvals','content_items','approval_revisions',
    'project_files','time_entries','attendance_records','leave_requests','invoices',
    'invoice_items','payments','expenses','retainers','automations','automation_runs',
    'knowledge_articles','activity_logs','departments'
  ] LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=target AND column_name='organization_id') THEN
      EXECUTE format('DROP POLICY IF EXISTS owner_organization_read ON public.%I', target);
      EXECUTE format('CREATE POLICY owner_organization_read ON public.%I FOR SELECT TO authenticated USING (public.has_org_role(organization_id, ARRAY[''owner'']::text[]))', target);
    END IF;
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.owner_can_read_profile(p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.memberships target
    JOIN public.memberships actor ON actor.organization_id=target.organization_id
    WHERE target.user_id=p_user AND actor.user_id=(SELECT auth.uid()) AND actor.role='owner'
  );
$$;
REVOKE ALL ON FUNCTION public.owner_can_read_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_can_read_profile(uuid) TO authenticated;
DROP POLICY IF EXISTS owner_organization_profile_read ON public.profiles;
CREATE POLICY owner_organization_profile_read ON public.profiles FOR SELECT TO authenticated
  USING (public.owner_can_read_profile(id));
COMMIT;

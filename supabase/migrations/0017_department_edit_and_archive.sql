-- Archive instead of deleting: retain every foreign key and historical record.
BEGIN;
ALTER TABLE public.departments ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archived_members jsonb;
CREATE INDEX IF NOT EXISTS idx_departments_live ON public.departments(organization_id) WHERE archived_at IS NULL;
DROP INDEX IF EXISTS public.uq_departments_org_name_normalized;
CREATE UNIQUE INDEX IF NOT EXISTS uq_departments_org_name_normalized
  ON public.departments(organization_id, lower(btrim(name))) WHERE archived_at IS NULL;
CREATE OR REPLACE FUNCTION public.can_view_department(p_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.departments d JOIN public.memberships m ON m.organization_id = d.organization_id
    WHERE d.id = p_id AND d.archived_at IS NULL AND m.user_id = auth.uid() AND m.role <> 'client'
      AND (m.role IN ('owner','admin','project_manager') OR (m.role IN ('member','team_member','department_manager') AND (m.department_id = d.id OR d.lead_id = auth.uid())))
  );
$$;
CREATE OR REPLACE FUNCTION public.department_command(p_org uuid, p_action text, p_id uuid DEFAULT NULL, p_payload jsonb DEFAULT '{}')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_actor uuid := auth.uid(); v_role text; v_dept public.departments%ROWTYPE;
  v_id uuid := p_id; v_ids uuid[]; v_user uuid; v_lead uuid;
  v_name text; v_archive_members jsonb; v_removed uuid[]; v_target public.memberships%ROWTYPE;
BEGIN
  SELECT role INTO v_role FROM public.memberships WHERE organization_id = p_org AND user_id = v_actor;
  IF v_actor IS NULL OR v_role IS NULL OR v_role = 'client' THEN
    RAISE EXCEPTION 'Department access denied.' USING ERRCODE = '42501';
  END IF;
  IF p_action = 'create' THEN
    IF v_role NOT IN ('owner','admin') THEN RAISE EXCEPTION 'Only workspace administrators can create departments.' USING ERRCODE = '42501'; END IF;
  ELSE
    SELECT * INTO v_dept FROM public.departments WHERE id = p_id AND organization_id = p_org AND archived_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Department not found.' USING ERRCODE = 'P0002'; END IF;
    IF v_role NOT IN ('owner','admin') AND NOT (v_role = 'department_manager' AND v_dept.lead_id IS NOT DISTINCT FROM v_actor) THEN
      RAISE EXCEPTION 'You cannot manage this department.' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF p_action IN ('create','update') THEN
    v_name := btrim(p_payload->>'name');
    IF v_name IS NULL OR length(v_name) NOT BETWEEN 1 AND 120 OR length(coalesce(p_payload->>'description','')) > 1000
      OR coalesce(p_payload->>'status','active') NOT IN ('active','inactive') THEN
      RAISE EXCEPTION 'Invalid department information.' USING ERRCODE = '22023';
    END IF;
    v_lead := nullif(p_payload->>'leadId','')::uuid;
    -- Manager reassignment is reserved for administrators.
    IF p_action = 'update' AND v_role NOT IN ('owner','admin') AND v_lead IS DISTINCT FROM v_dept.lead_id THEN
      RAISE EXCEPTION 'Only administrators can assign managers.' USING ERRCODE = '42501';
    END IF;
  END IF;
  SELECT coalesce(array_agg(DISTINCT x::uuid), '{}'::uuid[]) INTO v_ids
    FROM jsonb_array_elements_text(coalesce(p_payload->'memberIds', '[]'::jsonb)) x;
  IF cardinality(v_ids) > 500 THEN RAISE EXCEPTION 'Select at most 500 members.' USING ERRCODE = '22023'; END IF;
  IF v_lead IS NOT NULL AND p_action IN ('create','update') THEN v_ids := array_append(v_ids, v_lead); END IF;
  -- Lock all affected assignments in a stable order, including removals.
  PERFORM 1 FROM public.memberships WHERE organization_id=p_org
    AND (department_id=p_id OR user_id=ANY(v_ids)) ORDER BY user_id FOR UPDATE;
  -- Lock selected memberships in a stable order to serialize competing assignments.
  FOR v_user IN SELECT DISTINCT unnest(v_ids) ORDER BY 1 LOOP
    SELECT * INTO v_target FROM public.memberships WHERE organization_id = p_org AND user_id = v_user FOR UPDATE;
    IF NOT FOUND OR v_target.role = 'client' OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user AND deleted_at IS NULL) THEN
      RAISE EXCEPTION 'Selected user is not an internal workspace member.' USING ERRCODE = '22023';
    END IF;
    IF v_target.department_id IS NOT NULL AND v_target.department_id IS DISTINCT FROM p_id THEN
      RAISE EXCEPTION 'A selected user already belongs to another department. Remove that assignment first.' USING ERRCODE = '23514';
    END IF;
  END LOOP;
  IF p_action = 'create' THEN
    INSERT INTO public.departments(organization_id,name,description,lead_id,status,created_by)
    VALUES(p_org,v_name,nullif(btrim(p_payload->>'description'),''),v_lead,coalesce(p_payload->>'status','active'),v_actor) RETURNING id INTO v_id;
  ELSIF p_action = 'update' THEN
    UPDATE public.departments SET name=v_name,description=nullif(btrim(p_payload->>'description'),''),lead_id=v_lead,status=p_payload->>'status',updated_at=now() WHERE id=p_id;
    -- Presence-sensitive: legacy metadata-only updates keep their memberships.
    IF p_payload ? 'memberIds' THEN
      SELECT coalesce(array_agg(user_id), '{}'::uuid[]) INTO v_removed FROM public.memberships
        WHERE organization_id=p_org AND department_id=p_id AND NOT (user_id=ANY(v_ids));
      UPDATE public.memberships SET department_id=NULL,department_joined_at=NULL,department_added_by=NULL
        WHERE organization_id=p_org AND department_id=p_id AND user_id=ANY(v_removed);
      UPDATE public.profiles SET department_id=NULL WHERE id=ANY(v_removed) AND department_id=p_id;
    END IF;
  ELSIF p_action = 'remove_member' THEN
    v_user := (p_payload->>'userId')::uuid;
    IF v_dept.lead_id = v_user THEN RAISE EXCEPTION 'Reassign or clear the department manager before removing this member.' USING ERRCODE = '23514'; END IF;
    UPDATE public.memberships SET department_id=NULL,department_joined_at=NULL,department_added_by=NULL
      WHERE organization_id=p_org AND user_id=v_user AND department_id=p_id;
    UPDATE public.profiles SET department_id=NULL WHERE id=v_user AND department_id=p_id;
  ELSIF p_action = 'delete' THEN
    IF v_role NOT IN ('owner','admin') THEN RAISE EXCEPTION 'Only administrators can delete departments.' USING ERRCODE = '42501'; END IF;
    SELECT coalesce(jsonb_agg(jsonb_build_object('userId',user_id,'joinedAt',department_joined_at,'addedBy',department_added_by)), '[]'::jsonb)
      INTO v_archive_members FROM public.memberships WHERE organization_id=p_org AND department_id=p_id;
    UPDATE public.memberships SET department_id=NULL,department_joined_at=NULL,department_added_by=NULL WHERE organization_id=p_org AND department_id=p_id;
    UPDATE public.profiles SET department_id=NULL WHERE department_id=p_id;
    UPDATE public.departments SET archived_at=now(),archived_by=v_actor,archived_members=v_archive_members,status='inactive',updated_at=now() WHERE id=p_id AND organization_id=p_org;
  ELSIF p_action <> 'add_members' THEN RAISE EXCEPTION 'Unknown department operation.' USING ERRCODE = '22023';
  END IF;
  IF p_action IN ('create','update','add_members') THEN
    UPDATE public.memberships SET department_id=v_id,department_joined_at=now(),department_added_by=v_actor
      WHERE organization_id=p_org AND user_id=ANY(v_ids) AND department_id IS DISTINCT FROM v_id;
    -- Keep legacy profile-based directory, workload and dashboard readers synchronized.
    UPDATE public.profiles SET department_id=v_id WHERE id=ANY(v_ids) AND department_id IS DISTINCT FROM v_id;
  END IF;
  INSERT INTO public.activity_logs(organization_id,actor_id,action,entity_type,entity_id,summary)
    VALUES(p_org,v_actor,'department.'||p_action,'departments',v_id,'Department '||p_action||': '||coalesce(v_name,v_dept.name)||CASE WHEN p_action='delete' THEN ' (archived; history preserved)' ELSE '' END);
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.department_command(uuid,text,uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.department_command(uuid,text,uuid,jsonb) TO authenticated;


COMMIT;

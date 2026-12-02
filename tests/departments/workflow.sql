\set ON_ERROR_STOP on
SELECT set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
DO $$
DECLARE d uuid; d2 uuid; n integer;
BEGIN
 d := public.department_command('10000000-0000-4000-8000-000000000001','create',NULL,'{"name":"Development","memberIds":["20000000-0000-4000-8000-000000000002","20000000-0000-4000-8000-000000000003","20000000-0000-4000-8000-000000000003"],"leadId":"20000000-0000-4000-8000-000000000002"}');
 ASSERT (SELECT count(*)=2 FROM memberships WHERE department_id=d),'Creation must deduplicate and assign manager';
 ASSERT (SELECT count(*)=2 FROM profiles WHERE department_id=d),'Legacy profile synchronization';
 PERFORM public.department_command('10000000-0000-4000-8000-000000000001','add_members',d,'{"memberIds":["20000000-0000-4000-8000-000000000004"]}');
 PERFORM public.department_command('10000000-0000-4000-8000-000000000001','add_members',d,'{"memberIds":["20000000-0000-4000-8000-000000000004"]}');
 ASSERT (SELECT count(*)=3 FROM memberships WHERE department_id=d),'Idempotent add';
 PERFORM public.department_command('10000000-0000-4000-8000-000000000001','remove_member',d,'{"userId":"20000000-0000-4000-8000-000000000003"}');
 ASSERT (SELECT count(*)=2 FROM memberships WHERE department_id=d),'Remove updates count';
 ASSERT EXISTS(SELECT 1 FROM profiles WHERE id='20000000-0000-4000-8000-000000000003'),'Remove preserves account';
 BEGIN
  PERFORM public.department_command('10000000-0000-4000-8000-000000000001','remove_member',d,'{"userId":"20000000-0000-4000-8000-000000000002"}');
  RAISE EXCEPTION 'Expected manager protection';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  PERFORM public.department_command('10000000-0000-4000-8000-000000000001','create',NULL,'{"name":" development "}');
  RAISE EXCEPTION 'Expected duplicate prevention';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
  PERFORM public.department_command('10000000-0000-4000-8000-000000000001','create',NULL,'{"name":""}');
  RAISE EXCEPTION 'Expected empty name rejection';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 FOREACH n IN ARRAY ARRAY[6,8,99] LOOP
  BEGIN
   PERFORM public.department_command('10000000-0000-4000-8000-000000000001','create',NULL,jsonb_build_object('name','Invalid','memberIds',jsonb_build_array('20000000-0000-4000-8000-'||lpad(n::text,12,'0'))));
   RAISE EXCEPTION 'Expected invalid/client/other tenant rejection';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 END LOOP;
 ASSERT NOT EXISTS(SELECT 1 FROM departments WHERE name='Invalid'),'Failed creation rolls back';
 d2:=public.department_command('10000000-0000-4000-8000-000000000001','create',NULL,'{"name":"Design"}');
 ASSERT (SELECT count(*)=0 FROM memberships WHERE department_id=d2),'Empty departments allowed';
 BEGIN
  PERFORM public.department_command('10000000-0000-4000-8000-000000000001','add_members',d2,'{"memberIds":["20000000-0000-4000-8000-000000000002"]}');
  RAISE EXCEPTION 'Expected existing assignment conflict';
 EXCEPTION WHEN check_violation THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',false);
 ASSERT public.can_view_department(d),'Manager visibility';
 ASSERT NOT public.can_view_department(d2),'Manager cannot view unrelated department';
 PERFORM public.department_command('10000000-0000-4000-8000-000000000001','add_members',d,'{"memberIds":["20000000-0000-4000-8000-000000000005"]}');
 BEGIN
  PERFORM public.department_command('10000000-0000-4000-8000-000000000001','create',NULL,'{"name":"Forbidden"}');
  RAISE EXCEPTION 'Expected manager creation denial';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  PERFORM public.department_command('10000000-0000-4000-8000-000000000001','add_members',d2,'{"memberIds":["20000000-0000-4000-8000-000000000003"]}');
  RAISE EXCEPTION 'Expected unrelated manager denial';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000007',false);
 ASSERT NOT public.can_view_department(d),'Unrelated member cannot view';
 PERFORM set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000006',false);
 ASSERT NOT public.can_view_department(d),'Client cannot view';
 BEGIN
  PERFORM public.department_command('10000000-0000-4000-8000-000000000001','add_members',d,'{"memberIds":["20000000-0000-4000-8000-000000000003"]}');
  RAISE EXCEPTION 'Expected client write denial';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
 PERFORM public.department_command('10000000-0000-4000-8000-000000000001','update',d,'{"name":"Development","description":"Updated","leadId":null,"status":"inactive"}');
 PERFORM public.department_command('10000000-0000-4000-8000-000000000001','remove_member',d,'{"userId":"20000000-0000-4000-8000-000000000002"}');
 ASSERT (SELECT status='inactive' AND lead_id IS NULL FROM departments WHERE id=d),'Reassignment and status';
 PERFORM public.department_command('10000000-0000-4000-8000-000000000001','delete',d,'{}');
 ASSERT (SELECT count(*)=8 FROM profiles),'Department deletion preserves accounts';
 ASSERT NOT EXISTS(SELECT 1 FROM memberships WHERE department_id=d),'Delete clears membership';
 RAISE NOTICE 'PASS: creation, manager assignment, deduplication, add/remove, account preservation, rollback, validation, duplicate names, tenant isolation, scoped managers, client denial, status, deletion';
END $$;
SET ROLE authenticated;
DO $$ BEGIN
 BEGIN
  UPDATE profiles SET department_id=(SELECT id FROM departments LIMIT 1) WHERE id='20000000-0000-4000-8000-000000000001';
  RAISE EXCEPTION 'Expected direct profile assignment denial';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  UPDATE memberships SET department_id=(SELECT id FROM departments LIMIT 1) WHERE user_id='20000000-0000-4000-8000-000000000001';
  RAISE EXCEPTION 'Expected direct membership assignment denial';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  INSERT INTO departments(organization_id,name) VALUES('10000000-0000-4000-8000-000000000001','Bypass');
  RAISE EXCEPTION 'Expected direct create denial';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 RAISE NOTICE 'PASS: direct table write bypasses denied';
END $$;
RESET ROLE;
-- Read policies must enforce the same visibility when the API is bypassed.
SELECT set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000007',false);
SET ROLE authenticated;
DO $$ BEGIN
 ASSERT (SELECT count(*)=0 FROM departments),'RLS hides unrelated departments';
 RAISE NOTICE 'PASS: unrelated users cannot read departments directly';
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
-- Simulate a failure after the department and memberships have been written.
ALTER TABLE activity_logs ADD CONSTRAINT simulated_audit_failure CHECK (action <> 'department.create') NOT VALID;
DO $$ BEGIN
 BEGIN
  PERFORM public.department_command('10000000-0000-4000-8000-000000000001','create',NULL,'{"name":"Rollback after write","memberIds":["20000000-0000-4000-8000-000000000007"]}');
  RAISE EXCEPTION 'Expected simulated audit failure';
 EXCEPTION WHEN check_violation THEN NULL; END;
 ASSERT NOT EXISTS(SELECT 1 FROM departments WHERE name='Rollback after write'),'Department insert rolled back';
 ASSERT (SELECT department_id IS NULL FROM memberships WHERE user_id='20000000-0000-4000-8000-000000000007'),'Membership rolled back';
 ASSERT (SELECT department_id IS NULL FROM profiles WHERE id='20000000-0000-4000-8000-000000000007'),'Profile rolled back';
 RAISE NOTICE 'PASS: failures after writing roll back department, membership and profile together';
END $$;
ALTER TABLE activity_logs DROP CONSTRAINT simulated_audit_failure;

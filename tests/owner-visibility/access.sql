SET ROLE authenticated;
DO $$ DECLARE n int; actor uuid; records jsonb; baseline record; BEGIN
 FOR baseline IN SELECT * FROM visibility_baseline LOOP
   PERFORM set_config('request.jwt.claim.sub',baseline.actor::text,false);
   ASSERT test_visibility_snapshot()=baseline.records,'Nonowner access changed';
 END LOOP;
 FOR n IN 1..2 LOOP
  actor:=('20000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid;
  PERFORM set_config('request.jwt.claim.sub',actor::text,false);
  ASSERT (SELECT count(*)=1 FROM projects),'Owner sees organization project without project membership';
  ASSERT (SELECT count(*)=2 FROM tasks),'Owner sees assigned and unassigned tasks';
  ASSERT (SELECT count(*)=10 FROM memberships),'Owner sees all roles in organization';
  ASSERT (SELECT count(*)=1 FROM clients),'Owner sees organization client';
  ASSERT (SELECT count(*)=1 FROM departments),'Owner sees organization department';
  ASSERT (SELECT count(*)=1 FROM invoices),'Owner sees organization finance';
  ASSERT (SELECT count(*)=1 FROM attendance_records),'Owner sees another member attendance';
  ASSERT (SELECT count(*)=1 FROM time_entries),'Owner sees another member work log';
  ASSERT (SELECT count(*)=1 FROM task_checklist_comments),'Owner sees descendant work history';
  ASSERT NOT EXISTS(SELECT 1 FROM projects WHERE organization_id='10000000-0000-4000-8000-000000000002'),'Cross-organization list and direct ID hidden';
  ASSERT NOT EXISTS(SELECT 1 FROM tasks WHERE id='60000000-0000-4000-8000-000000000003'),'Cross-organization direct task lookup blocked';
 END LOOP;
 RAISE NOTICE 'PASS: both Owners see the complete tenant; other roles exactly match pre-migration snapshots; cross-tenant reads remain blocked';
END $$;
RESET ROLE;
DO $$ BEGIN
 ASSERT NOT EXISTS(SELECT 1 FROM pg_policies WHERE policyname LIKE 'owner_organization%' AND cmd <> 'SELECT'),'Owner migration must not expand write policies';
END $$;

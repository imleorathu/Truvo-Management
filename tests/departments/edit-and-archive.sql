\set ON_ERROR_STOP on
SELECT set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
DO $$ DECLARE d uuid; p uuid; original_join timestamptz; BEGIN
 d:=department_command('10000000-0000-4000-8000-000000000001','create',NULL,'{"name":"Edit archive regression","leadId":"20000000-0000-4000-8000-000000000002","memberIds":[]}');
 SELECT department_joined_at INTO original_join FROM memberships WHERE department_id=d;
 PERFORM department_command('10000000-0000-4000-8000-000000000001','update',d,'{"name":"Edited name","description":"Edited description","leadId":"20000000-0000-4000-8000-000000000002","status":"inactive","memberIds":["20000000-0000-4000-8000-000000000004","20000000-0000-4000-8000-000000000005"]}');
 ASSERT (SELECT count(*)=3 FROM memberships WHERE department_id=d),'Full update assigns multiple members and manager';
 ASSERT (SELECT department_joined_at=original_join FROM memberships WHERE user_id='20000000-0000-4000-8000-000000000002'),'Unchanged member retains joined date';
 ASSERT (SELECT name='Edited name' AND description='Edited description' AND status='inactive' FROM departments WHERE id=d),'Metadata changes saved under original ID';
 PERFORM department_command('10000000-0000-4000-8000-000000000001','update',d,'{"name":"Edited name","description":"","leadId":"20000000-0000-4000-8000-000000000004","status":"active","memberIds":["20000000-0000-4000-8000-000000000005"]}');
 ASSERT (SELECT count(*)=2 FROM memberships WHERE department_id=d),'Full update removes omitted members';
 ASSERT (SELECT department_id IS NULL FROM profiles WHERE id='20000000-0000-4000-8000-000000000002'),'Removed manager legacy profile cleared';
 PERFORM department_command('10000000-0000-4000-8000-000000000001','update',d,'{"name":"Edited name","description":"metadata only","leadId":"20000000-0000-4000-8000-000000000004","status":"active"}');
 ASSERT (SELECT count(*)=2 FROM memberships WHERE department_id=d),'Legacy metadata-only payload must retain members';
 BEGIN
   PERFORM department_command('10000000-0000-4000-8000-000000000001','update',d,'{"name":"Should roll back","description":"","leadId":null,"status":"active","memberIds":["20000000-0000-4000-8000-000000000008"]}');
   RAISE EXCEPTION 'Expected invalid tenant rejection';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 ASSERT (SELECT name='Edited name' FROM departments WHERE id=d),'Invalid full save preserves metadata';
 ASSERT (SELECT count(*)=2 FROM memberships WHERE department_id=d),'Invalid full save preserves members';
 INSERT INTO projects(department_id) VALUES(d) RETURNING id INTO p;
 INSERT INTO tasks(project_id) VALUES(p);
 INSERT INTO project_members VALUES(p,'20000000-0000-4000-8000-000000000004');
 INSERT INTO time_entries(user_id) VALUES('20000000-0000-4000-8000-000000000004');
 INSERT INTO attendance_records(user_id) VALUES('20000000-0000-4000-8000-000000000004');
 INSERT INTO invoices(project_id) VALUES(p);
 INSERT INTO project_files(department_id) VALUES(d);
 INSERT INTO workspace_invites(department_id) VALUES(d);
 PERFORM set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000005',false);
 BEGIN
   PERFORM department_command('10000000-0000-4000-8000-000000000001','delete',d,'{}');
   RAISE EXCEPTION 'Expected member deletion denial';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
 PERFORM department_command('10000000-0000-4000-8000-000000000001','delete',d,'{}');
 ASSERT (SELECT archived_at IS NOT NULL AND jsonb_array_length(archived_members)=2 FROM departments WHERE id=d),'Archive retains department and membership history';
 ASSERT (SELECT department_id=d FROM projects WHERE id=p),'Historical project reference preserved';
 ASSERT (SELECT department_id=d FROM project_files LIMIT 1),'File reference preserved';
 ASSERT (SELECT department_id=d FROM workspace_invites LIMIT 1),'Invitation reference preserved';
 ASSERT (SELECT count(*)=1 FROM tasks WHERE project_id=p),'Tasks preserved';
 ASSERT (SELECT count(*)=1 FROM project_members WHERE project_id=p),'Project membership preserved';
 ASSERT (SELECT count(*)=1 FROM invoices WHERE project_id=p),'Invoices preserved';
 ASSERT (SELECT count(*)=1 FROM time_entries),'Work logs preserved';
 ASSERT (SELECT count(*)=1 FROM attendance_records),'Attendance preserved';
 ASSERT NOT EXISTS(SELECT 1 FROM memberships WHERE department_id=d),'Only active department assignments cleared';
 ASSERT (SELECT count(*)=8 FROM profiles),'All user profiles preserved';
 ASSERT EXISTS(SELECT 1 FROM activity_logs WHERE entity_id=d AND action='department.delete'),'Archive audited';
 BEGIN
   PERFORM department_command('10000000-0000-4000-8000-000000000001','update',d,'{"name":"Revive","leadId":null,"status":"active"}');
   RAISE EXCEPTION 'Expected archived mutation rejection';
 EXCEPTION WHEN no_data_found THEN NULL; END;
 RAISE NOTICE 'PASS: atomic full editing, legacy compatibility, manager changes, all historical relationships and archive history';
END $$;

ALTER TABLE auth.users DISABLE TRIGGER on_auth_user_created_truvo;
INSERT INTO auth.users(id,email) SELECT ('20000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'user'||n||'@example.test' FROM generate_series(1,12) n;
INSERT INTO profiles(id,full_name) SELECT id,email FROM auth.users;
INSERT INTO organizations(id,name,slug) VALUES ('10000000-0000-4000-8000-000000000001','Org A','org-a'),('10000000-0000-4000-8000-000000000002','Org B','org-b');
INSERT INTO memberships(organization_id,user_id,role) SELECT CASE WHEN n>10 THEN '10000000-0000-4000-8000-000000000002' ELSE '10000000-0000-4000-8000-000000000001' END::uuid,('20000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,CASE n WHEN 1 THEN 'owner' WHEN 2 THEN 'owner' WHEN 3 THEN 'admin' WHEN 4 THEN 'project_manager' WHEN 5 THEN 'department_manager' WHEN 6 THEN 'account_manager' WHEN 7 THEN 'finance_manager' WHEN 8 THEN 'member' WHEN 9 THEN 'freelancer' WHEN 10 THEN 'client' WHEN 11 THEN 'owner' ELSE 'member' END FROM generate_series(1,12) n;
INSERT INTO clients(id,organization_id,name) VALUES ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Client A'),('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','Client B');
INSERT INTO departments(id,organization_id,name,lead_id) VALUES ('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Department A','20000000-0000-4000-8000-000000000005'),('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','Department B',null);
INSERT INTO projects(id,organization_id,title,client_id,created_by,manager_id,department_id) SELECT ('50000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,('10000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'Project '||n,('30000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,('20000000-0000-4000-8000-'||lpad(CASE WHEN n=1 THEN '1' ELSE '11' END,12,'0'))::uuid,('20000000-0000-4000-8000-'||lpad(CASE WHEN n=1 THEN '4' ELSE '11' END,12,'0'))::uuid,('40000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid FROM generate_series(1,2) n;
INSERT INTO tasks(id,organization_id,project_id,title,assignee_id,created_by) VALUES ('60000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','Assigned task','20000000-0000-4000-8000-000000000008','20000000-0000-4000-8000-000000000001'),('60000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','Unassigned task',null,'20000000-0000-4000-8000-000000000001'),('60000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000002','Other org task','20000000-0000-4000-8000-000000000012','20000000-0000-4000-8000-000000000011');
INSERT INTO task_checklists(id,organization_id,task_id,title) VALUES ('70000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','Checklist A');
INSERT INTO task_checklist_completions(organization_id,checklist_item_id,task_id,assigned_user_id,is_completed) VALUES ('10000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000008',true);
INSERT INTO task_checklist_comments(organization_id,checklist_item_id,task_id,assigned_user_id,author_user_id,comment_text) VALUES ('10000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000008','20000000-0000-4000-8000-000000000008','Work performed');
INSERT INTO time_entries(organization_id,user_id,description,duration_minutes) VALUES ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000008','Work A',60),('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000012','Work B',90);
INSERT INTO project_files(organization_id,project_id,file_name,storage_path) VALUES ('10000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','File A','org-a/file-a');
INSERT INTO invoices(organization_id,client_id,invoice_number,amount) VALUES ('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','INV-A',100);
INSERT INTO attendance_records(organization_id,user_id,work_date,clock_in_at) VALUES ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000008',CURRENT_DATE,now());
CREATE TABLE visibility_baseline(actor uuid PRIMARY KEY, records jsonb);
CREATE FUNCTION test_visibility_snapshot() RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE t text; ids jsonb; result jsonb:='{}'; BEGIN
 FOREACH t IN ARRAY ARRAY['projects','tasks','clients','departments','memberships','profiles','task_assignments','task_checklists','task_checklist_completions','task_checklist_comments','time_entries','attendance_records','invoices','project_files'] LOOP
  EXECUTE format('SELECT coalesce(jsonb_agg(id ORDER BY id),''[]''::jsonb) FROM public.%I',t) INTO ids;
  result:=result||jsonb_build_object(t,ids);
 END LOOP; RETURN result;
END $$;
SET ROLE authenticated;
DO $$ DECLARE n int; actor uuid; BEGIN
 FOR n IN 3..10 LOOP
  actor:=('20000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid;
  PERFORM set_config('request.jwt.claim.sub',actor::text,false);
  INSERT INTO visibility_baseline VALUES(actor,test_visibility_snapshot());
 END LOOP;
END $$;
RESET ROLE;

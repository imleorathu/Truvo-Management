-- TRUVO Agency OS — Migration 0016: SECURITY DEFINER Function Privilege Hardening
-- Revokes unnecessary PUBLIC / anon / authenticated EXECUTE privileges on trigger functions
-- and revokes anon EXECUTE on authenticated-only RPC/helper functions.

REVOKE ALL ON FUNCTION public.guard_attendance_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_client_request_org() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_creative_approval_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_leave_request_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_notification_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_time_entry_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_task_assignment_from_task() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.can_access_task(uuid, uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_task(uuid, uuid, uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.submit_checklist_item_action(uuid, uuid, uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_checklist_item_action(uuid, uuid, uuid, uuid, text, text) TO authenticated;

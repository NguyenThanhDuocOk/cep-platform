-- Disable ADMIN-003 while retaining assignments and audit. Keep the reasonless RPC retired.
begin;
drop function public.admin_audit_history(text,text,text,text,text,integer);
drop function public.admin_role_catalog(text,integer);
drop function public.set_user_role(uuid,text,boolean,text,boolean);
notify pgrst, 'reload schema';
commit;

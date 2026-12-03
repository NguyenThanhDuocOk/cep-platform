-- Disable ADMIN-002 endpoints; retain account codes, restrictions, audit and provisioning.
-- Restoring the old application alone would bypass the app-level session gate.
begin;
drop function public.admin_account_finish(bigint,uuid,uuid,boolean);
drop function public.admin_account_request(uuid,text,text,text);
drop function public.admin_account_lock(text,boolean,text);
drop function public.admin_account_update(text,text,text,text);
drop function public.admin_account(text);
drop function public.admin_accounts(text,text,text,text,text,integer);
commit;

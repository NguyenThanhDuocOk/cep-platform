-- Disable direct publication without changing any content or publication history.
begin;
drop function public.wiki_publish_draft(text,uuid,timestamptz,jsonb,jsonb);
create or replace function public.wiki_v1_capabilities() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select case when cep_wiki.has_staff_role() then jsonb_build_object(
    'rankings',true,'translation',true,'media',true,'selfReview',true) else null end;
$$;
notify pgrst,'reload schema';
commit;

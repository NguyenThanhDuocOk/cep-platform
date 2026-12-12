begin;
-- Feature disable preserves saved data, editorial history and published asset reads.
revoke execute on function public.wiki_translation_request(text,integer,jsonb),
  public.wiki_import_drafts(text,jsonb,boolean), public.wiki_register_media(uuid,integer,integer,text,text,text),
  public.wiki_finish_media(uuid), public.wiki_save_university(text,text) from authenticated;
notify pgrst, 'reload schema';
commit;

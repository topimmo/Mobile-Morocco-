-- Dedicated public creative bucket for approved commercial banner campaigns.
-- Uploads are private to the authenticated advertiser until campaign approval;
-- public read access is harmless because campaign serving still gates the URLs
-- behind active booking + verified payment in get_active_ad_banner().

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'commercial-ad-creatives',
  'commercial-ad-creatives',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "commercial ad creatives public read" on storage.objects;
create policy "commercial ad creatives public read"
on storage.objects for select to public
using (bucket_id = 'commercial-ad-creatives');

drop policy if exists "commercial ad creatives owner upload" on storage.objects;
create policy "commercial ad creatives owner upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'commercial-ad-creatives'
  and owner_id = (select auth.uid())::text
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  and split_part(name, '/', 3) ~* '^(desktop|mobile)\.(jpg|jpeg|png|webp)$'
);

drop policy if exists "commercial ad creatives owner delete" on storage.objects;
create policy "commercial ad creatives owner delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'commercial-ad-creatives'
  and owner_id = (select auth.uid())::text
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
);

commit;

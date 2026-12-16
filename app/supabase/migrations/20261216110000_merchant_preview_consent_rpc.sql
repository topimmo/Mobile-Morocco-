-- Atomically record a merchant's preview decision and synchronize staged candidates.
create or replace function public.record_merchant_preview_consent(
  p_token_hash text,
  p_action text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_prospect_id uuid;
  v_current_consent text;
  v_next_consent text;
  v_consent_text text;
begin
  if p_action not in ('approve', 'decline')
     or p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}
    raise exception 'invalid_request' using errcode = '22023';
  end if;

  select id, consent_status
    into v_prospect_id, v_current_consent
  from public.merchant_prospects
  where preview_token_hash = p_token_hash
    and preview_expires_at > pg_catalog.now()
    and preview_status in ('shared', 'ready')
    and consent_status not in ('granted', 'declined', 'withdrawn')
  for update;

  if v_prospect_id is null then
    raise exception 'invalid_or_already_recorded' using errcode = 'P0001';
  end if;

  v_next_consent := case when p_action = 'approve' then 'granted' else 'declined' end;
  v_consent_text := case
    when p_action = 'approve' then
      'أوافق على استخدام المعلومات والصور المعروضة في هذه المعاينة لإنشاء صفحة/إعلانات لنشاطي على Mobile Morocco، بعد مراجعة الإدارة النهائية. أفهم أن هذه الموافقة لا تنشر المحتوى تلقائياً، ويمكنني طلب سحبها.'
    else
      'رفض صاحب النشاط استخدام المعلومات والصور المعروضة في المعاينة.'
  end;

  update public.merchant_prospects
  set consent_status = v_next_consent,
      consent_recorded_at = pg_catalog.now(),
      consent_text_version = '2026-12-16-v1',
      consent_text = v_consent_text,
      preview_status = case when p_action = 'approve' then 'shared' else 'declined' end,
      preview_token_hash = case when p_action = 'approve' then preview_token_hash else null end,
      preview_expires_at = case when p_action = 'approve' then preview_expires_at else null end,
      updated_at = pg_catalog.now()
  where id = v_prospect_id;

  update public.catalog_import_candidates
  set consent_status = v_next_consent,
      updated_at = pg_catalog.now()
  where prospect_id = v_prospect_id
    and consent_status in ('unknown', 'requested');

  return pg_catalog.jsonb_build_object(
    'success', true,
    'consent', v_next_consent,
    'notice', v_consent_text
  );
end;
$function$;

revoke all on function public.record_merchant_preview_consent(text, text) from public, anon, authenticated;
grant execute on function public.record_merchant_preview_consent(text, text) to service_role;

comment on function public.record_merchant_preview_consent(text, text) is
  'Atomically records a merchant decision for a hashed, unexpired preview token. Service role only.';
 then
    raise exception 'invalid_request' using errcode = '22023';
  end if;

  select id, consent_status
    into v_prospect_id, v_current_consent
  from public.merchant_prospects
  where preview_token_hash = p_token_hash
    and preview_expires_at > pg_catalog.now()
    and preview_status in ('shared', 'ready')
    and consent_status not in ('granted', 'declined', 'withdrawn')
  for update;

  if v_prospect_id is null then
    raise exception 'invalid_or_already_recorded' using errcode = 'P0001';
  end if;

  v_next_consent := case when p_action = 'approve' then 'granted' else 'declined' end;
  v_consent_text := case
    when p_action = 'approve' then
      'أوافق على استخدام المعلومات والصور المعروضة في هذه المعاينة لإنشاء صفحة/إعلانات لنشاطي على Mobile Morocco، بعد مراجعة الإدارة النهائية. أفهم أن هذه الموافقة لا تنشر المحتوى تلقائياً، ويمكنني طلب سحبها.'
    else
      'رفض صاحب النشاط استخدام المعلومات والصور المعروضة في المعاينة.'
  end;

  update public.merchant_prospects
  set consent_status = v_next_consent,
      consent_recorded_at = pg_catalog.now(),
      consent_text_version = '2026-12-16-v1',
      consent_text = v_consent_text,
      preview_status = case when p_action = 'approve' then 'shared' else 'declined' end,
      preview_token_hash = case when p_action = 'approve' then preview_token_hash else null end,
      preview_expires_at = case when p_action = 'approve' then preview_expires_at else null end,
      updated_at = pg_catalog.now()
  where id = v_prospect_id;

  update public.catalog_import_candidates
  set consent_status = v_next_consent,
      updated_at = pg_catalog.now()
  where prospect_id = v_prospect_id
    and consent_status in ('unknown', 'requested');

  return pg_catalog.jsonb_build_object(
    'success', true,
    'consent', v_next_consent,
    'notice', v_consent_text
  );
end;
$function$;

revoke all on function public.record_merchant_preview_consent(text, text) from public, anon, authenticated;
grant execute on function public.record_merchant_preview_consent(text, text) to service_role;

comment on function public.record_merchant_preview_consent(text, text) is
  'Atomically records a merchant decision for a hashed, unexpired preview token. Service role only.';

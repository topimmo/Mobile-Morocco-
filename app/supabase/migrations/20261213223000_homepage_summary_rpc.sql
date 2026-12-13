-- Consolidate public homepage counts into one RLS-respecting RPC.
-- SECURITY INVOKER ensures public callers only see rows allowed by existing RLS.
CREATE OR REPLACE FUNCTION public.get_homepage_summary()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  WITH item_type_counts AS (
    SELECT item_type, count(*)::integer AS item_count
    FROM public.items
    WHERE status = 'approved'
    GROUP BY item_type
  ),
  top_stores AS (
    SELECT id
    FROM public.stores
    WHERE status = 'approved'
    ORDER BY rating_avg DESC NULLS FIRST
    LIMIT 4
  ),
  top_store_item_counts AS (
    SELECT i.store_id, count(*)::integer AS item_count
    FROM public.items AS i
    INNER JOIN top_stores AS s ON s.id = i.store_id
    WHERE i.status = 'approved'
    GROUP BY i.store_id
  )
  SELECT jsonb_build_object(
    'category_counts',
      COALESCE(
        (SELECT jsonb_object_agg(item_type, item_count) FROM item_type_counts),
        '{}'::jsonb
      ),
    'total_items',
      COALESCE((SELECT sum(item_count) FROM item_type_counts), 0),
    'total_stores',
      (SELECT count(*)::integer FROM public.stores WHERE status = 'approved'),
    'total_services',
      (SELECT count(*)::integer FROM public.repair_services WHERE status = 'approved'),
    'store_item_counts',
      COALESCE(
        (SELECT jsonb_object_agg(store_id::text, item_count) FROM top_store_item_counts),
        '{}'::jsonb
      )
  );
$function$;

REVOKE ALL ON FUNCTION public.get_homepage_summary() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_homepage_summary() TO anon, authenticated;

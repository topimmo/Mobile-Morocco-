-- Aggregate approved listing counts for a bounded set of public store IDs.
-- Keep execution under the caller's RLS context; never elevate privileges.
CREATE INDEX IF NOT EXISTS items_approved_store_id_idx
  ON public.items (store_id)
  WHERE status = 'approved';

CREATE OR REPLACE FUNCTION public.get_store_item_counts(p_store_ids uuid[])
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT COALESCE(
    jsonb_object_agg(counts.store_id::text, counts.item_count),
    '{}'::jsonb
  )
  FROM (
    SELECT i.store_id, count(*)::integer AS item_count
    FROM public.items AS i
    WHERE i.status = 'approved'
      AND cardinality(COALESCE(p_store_ids, ARRAY[]::uuid[])) BETWEEN 1 AND 100
      AND i.store_id = ANY(COALESCE(p_store_ids, ARRAY[]::uuid[]))
    GROUP BY i.store_id
  ) AS counts;
$function$;

REVOKE ALL ON FUNCTION public.get_store_item_counts(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_store_item_counts(uuid[]) TO anon, authenticated;

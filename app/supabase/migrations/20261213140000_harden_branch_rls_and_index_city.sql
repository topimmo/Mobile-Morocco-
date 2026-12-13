-- Keep branch rows visible to their owner after expiry, but require an active Business plan for mutations.
DROP POLICY IF EXISTS store_branches_owner_select ON public.store_branches;
CREATE POLICY store_branches_owner_select ON public.store_branches
 FOR SELECT TO authenticated USING (
  (select public.is_admin()) OR EXISTS (
   SELECT 1 FROM public.stores s
   WHERE s.id=store_branches.store_id AND s.user_id=(select auth.uid())
  )
);

DROP POLICY IF EXISTS store_branches_owner_insert ON public.store_branches;
CREATE POLICY store_branches_owner_insert ON public.store_branches
 FOR INSERT TO authenticated WITH CHECK (
  (select public.is_admin()) OR (
   EXISTS (
    SELECT 1 FROM public.subscriptions sub
    WHERE sub.user_id=(select auth.uid()) AND sub.plan_id='business'
      AND sub.status='active' AND (sub.end_date IS NULL OR sub.end_date>now())
   )
   AND EXISTS (
    SELECT 1 FROM public.stores s
    WHERE s.id=store_branches.store_id AND s.user_id=(select auth.uid())
   )
  )
);

DROP POLICY IF EXISTS store_branches_owner_update ON public.store_branches;
CREATE POLICY store_branches_owner_update ON public.store_branches
 FOR UPDATE TO authenticated
 USING (
  (select public.is_admin()) OR (
   EXISTS (
    SELECT 1 FROM public.subscriptions sub
    WHERE sub.user_id=(select auth.uid()) AND sub.plan_id='business'
      AND sub.status='active' AND (sub.end_date IS NULL OR sub.end_date>now())
   )
   AND EXISTS (
    SELECT 1 FROM public.stores s
    WHERE s.id=store_branches.store_id AND s.user_id=(select auth.uid())
   )
  )
 )
 WITH CHECK (
  (select public.is_admin()) OR (
   EXISTS (
    SELECT 1 FROM public.subscriptions sub
    WHERE sub.user_id=(select auth.uid()) AND sub.plan_id='business'
      AND sub.status='active' AND (sub.end_date IS NULL OR sub.end_date>now())
   )
   AND EXISTS (
    SELECT 1 FROM public.stores s
    WHERE s.id=store_branches.store_id AND s.user_id=(select auth.uid())
   )
  )
 );

DROP POLICY IF EXISTS store_branches_owner_delete ON public.store_branches;
CREATE POLICY store_branches_owner_delete ON public.store_branches
 FOR DELETE TO authenticated USING (
  (select public.is_admin()) OR (
   EXISTS (
    SELECT 1 FROM public.subscriptions sub
    WHERE sub.user_id=(select auth.uid()) AND sub.plan_id='business'
      AND sub.status='active' AND (sub.end_date IS NULL OR sub.end_date>now())
   )
   AND EXISTS (
    SELECT 1 FROM public.stores s
    WHERE s.id=store_branches.store_id AND s.user_id=(select auth.uid())
   )
  )
);

-- The policy now checks the owner's own subscription directly; no exposed definer RPC is needed.
REVOKE ALL ON FUNCTION public.has_active_business_subscription() FROM PUBLIC,anon,authenticated;
DROP FUNCTION IF EXISTS public.has_active_business_subscription();
CREATE INDEX IF NOT EXISTS idx_store_branches_city_id ON public.store_branches(city_id);

DROP POLICY IF EXISTS store_branches_owner_select ON public.store_branches;
CREATE POLICY store_branches_owner_select ON public.store_branches
 FOR SELECT TO authenticated USING (
  public.is_admin() OR EXISTS (
   SELECT 1 FROM public.stores s WHERE s.id=store_branches.store_id AND s.user_id=auth.uid()
  )
);
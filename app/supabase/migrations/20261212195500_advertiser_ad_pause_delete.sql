-- Allow advertisers to pause and remove their own banner ads safely.
-- Owners may only update ads into the inactive state; reactivation remains admin-only.
DROP POLICY IF EXISTS ads_auth_update ON public.ads;
CREATE POLICY ads_auth_update
  ON public.ads
  FOR UPDATE
  TO authenticated
  USING ((advertiser_id = (SELECT auth.uid())) OR is_admin())
  WITH CHECK (
    is_admin()
    OR (
      advertiser_id = (SELECT auth.uid())
      AND is_active = false
    )
  );

-- An advertiser can remove their own ad even if it is currently active.
-- This avoids leaving a live banner published when the owner requests deletion.
DROP POLICY IF EXISTS ads_auth_delete ON public.ads;
CREATE POLICY ads_auth_delete
  ON public.ads
  FOR DELETE
  TO authenticated
  USING ((advertiser_id = (SELECT auth.uid())) OR is_admin());

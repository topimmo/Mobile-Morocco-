-- Restrict advertiser accounts to submitting and managing their own pending ads.
-- Approval, activation, payment state and counters remain administrator/server controlled.

ALTER TABLE public.ads ALTER COLUMN is_active SET DEFAULT false;

DROP POLICY IF EXISTS "ads_owner_all" ON public.ads;
DROP POLICY IF EXISTS "ads_owner_select" ON public.ads;
CREATE POLICY "ads_owner_select" ON public.ads
  FOR SELECT TO authenticated
  USING (advertiser_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "ads_owner_insert_pending" ON public.ads;
CREATE POLICY "ads_owner_insert_pending" ON public.ads
  FOR INSERT TO authenticated
  WITH CHECK (
    advertiser_id = (SELECT auth.uid())
    AND is_active = false
    AND impressions = 0
    AND clicks = 0
  );

DROP POLICY IF EXISTS "ads_owner_delete_pending" ON public.ads;
CREATE POLICY "ads_owner_delete_pending" ON public.ads
  FOR DELETE TO authenticated
  USING (advertiser_id = (SELECT auth.uid()) AND is_active = false);

DROP POLICY IF EXISTS "ad_campaigns_owner_all" ON public.ad_campaigns;
DROP POLICY IF EXISTS "ad_campaigns_owner_select" ON public.ad_campaigns;
CREATE POLICY "ad_campaigns_owner_select" ON public.ad_campaigns
  FOR SELECT TO authenticated
  USING (advertiser_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "ad_campaigns_owner_insert_draft" ON public.ad_campaigns;
CREATE POLICY "ad_campaigns_owner_insert_draft" ON public.ad_campaigns
  FOR INSERT TO authenticated
  WITH CHECK (
    advertiser_id = (SELECT auth.uid())
    AND status = 'draft'
    AND payment_status = 'pending'
    AND total_impressions = 0
    AND total_clicks = 0
  );

DROP POLICY IF EXISTS "ad_campaigns_owner_delete_draft" ON public.ad_campaigns;
CREATE POLICY "ad_campaigns_owner_delete_draft" ON public.ad_campaigns
  FOR DELETE TO authenticated
  USING (advertiser_id = (SELECT auth.uid()) AND status = 'draft');

DROP POLICY IF EXISTS "owner_update_bookings" ON public.ad_bookings;
DROP POLICY IF EXISTS "ad_bookings_owner_all" ON public.ad_bookings;
DROP POLICY IF EXISTS "ad_bookings_owner_select" ON public.ad_bookings;
CREATE POLICY "ad_bookings_owner_select" ON public.ad_bookings
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.ad_campaigns c
    WHERE c.id = ad_bookings.campaign_id AND c.advertiser_id = (SELECT auth.uid())
  ));

-- Account activity notifications: in-app records + Supabase Realtime delivery.
-- Notifications are generated only for meaningful events, not every row update.

CREATE OR REPLACE FUNCTION public.notify_account_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_new jsonb := to_jsonb(NEW);
  v_old jsonb;
  v_user_id uuid;
  v_related_id text;
  v_title text;
  v_message text;
  v_type text;
  v_status text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    v_old := to_jsonb(OLD);
  ELSE
    v_old := '{}'::jsonb;
  END IF;

  v_related_id := v_new->>'id';

  CASE TG_TABLE_NAME
    WHEN 'messages' THEN
      v_user_id := NULLIF(v_new->>'receiver_id', '')::uuid;
      IF v_user_id IS NULL OR v_user_id = NULLIF(v_new->>'sender_id', '')::uuid THEN
        RETURN NEW;
      END IF;
      v_type := 'new_message';
      v_title := 'رسالة جديدة | Nouveau message';
      v_message := left(COALESCE(v_new->>'content', 'لديك رسالة جديدة.'), 180);

    WHEN 'listings' THEN
      IF TG_OP <> 'UPDATE' OR v_new->>'status' IS NOT DISTINCT FROM v_old->>'status' THEN RETURN NEW; END IF;
      v_user_id := NULLIF(v_new->>'user_id', '')::uuid;
      v_type := 'listing_status';
      v_title := 'تحديث إعلانك | Mise à jour de votre annonce';
      v_message := 'تم تحديث حالة إعلانك إلى: ' || COALESCE(v_new->>'status', 'غير محدد');

    WHEN 'items' THEN
      IF TG_OP <> 'UPDATE' OR v_new->>'status' IS NOT DISTINCT FROM v_old->>'status' THEN RETURN NEW; END IF;
      SELECT user_id INTO v_user_id FROM stores WHERE id = NULLIF(v_new->>'store_id', '')::uuid;
      v_type := 'listing_status';
      v_title := 'تحديث منتجك | Mise à jour de votre produit';
      v_message := 'تم تحديث حالة المنتج إلى: ' || COALESCE(v_new->>'status', 'غير محدد');

    WHEN 'stores', 'repair_shops' THEN
      IF TG_OP <> 'UPDATE' OR v_new->>'status' IS NOT DISTINCT FROM v_old->>'status' THEN RETURN NEW; END IF;
      v_user_id := NULLIF(v_new->>'user_id', '')::uuid;
      v_type := 'account_update';
      v_title := 'تحديث نشاطك | Mise à jour de votre activité';
      v_message := 'تم تحديث حالة نشاطك إلى: ' || COALESCE(v_new->>'status', 'غير محدد');

    WHEN 'repair_services' THEN
      IF TG_OP <> 'UPDATE' OR v_new->>'status' IS NOT DISTINCT FROM v_old->>'status' THEN RETURN NEW; END IF;
      SELECT user_id INTO v_user_id FROM stores WHERE id = NULLIF(v_new->>'store_id', '')::uuid;
      v_type := 'listing_status';
      v_title := 'تحديث خدمتك | Mise à jour de votre service';
      v_message := 'تم تحديث حالة الخدمة إلى: ' || COALESCE(v_new->>'status', 'غير محدد');

    WHEN 'store_reviews' THEN
      IF TG_OP <> 'INSERT' THEN RETURN NEW; END IF;
      SELECT user_id INTO v_user_id FROM stores WHERE id = NULLIF(v_new->>'store_id', '')::uuid;
      v_type := 'review_received';
      v_title := 'تقييم جديد لنشاطك | Nouvel avis';
      v_message := 'توصل نشاطك بتقييم جديد (' || COALESCE(v_new->>'rating', '?') || '/5).';

    WHEN 'ad_campaigns' THEN
      IF TG_OP <> 'UPDATE'
         OR (v_new->>'status' IS NOT DISTINCT FROM v_old->>'status'
         AND v_new->>'payment_status' IS NOT DISTINCT FROM v_old->>'payment_status') THEN
        RETURN NEW;
      END IF;
      v_user_id := NULLIF(v_new->>'advertiser_id', '')::uuid;
      v_type := 'campaign_update';
      v_title := 'تحديث حملتك الإعلانية | Mise à jour de votre campagne';
      v_message := 'تم تحديث الحملة: ' || COALESCE(v_new->>'status', v_new->>'payment_status', 'تحديث جديد');

    WHEN 'ad_payment_submissions' THEN
      IF TG_OP <> 'UPDATE' OR v_new->>'status' IS NOT DISTINCT FROM v_old->>'status' THEN RETURN NEW; END IF;
      v_user_id := NULLIF(v_new->>'advertiser_id', '')::uuid;
      v_type := 'subscription_payment';
      v_title := 'تحديث إثبات الأداء | Mise à jour du paiement';
      v_message := 'تم تحديث حالة إثبات أداء إعلانك إلى: ' || COALESCE(v_new->>'status', 'غير محدد');

    WHEN 'job_applications' THEN
      IF TG_OP = 'INSERT' THEN
        SELECT creator_id INTO v_user_id FROM job_listings WHERE id = NULLIF(v_new->>'job_id', '')::uuid;
        v_type := 'job_request';
        v_title := 'طلب ترشح جديد | Nouvelle candidature';
        v_message := 'توصلت بطلب ترشح جديد لأحد عروض العمل.';
      ELSE
        IF v_new->>'status' IS NOT DISTINCT FROM v_old->>'status' THEN RETURN NEW; END IF;
        v_user_id := NULLIF(v_new->>'technician_id', '')::uuid;
        v_type := 'job_update';
        v_title := 'تحديث طلب الترشح | Mise à jour de candidature';
        v_message := 'تم تحديث حالة طلب الترشح إلى: ' || COALESCE(v_new->>'status', 'غير محدد');
      END IF;

    WHEN 'reports' THEN
      IF TG_OP <> 'UPDATE' OR v_new->>'status' IS NOT DISTINCT FROM v_old->>'status' THEN RETURN NEW; END IF;
      v_user_id := NULLIF(v_new->>'reporter_id', '')::uuid;
      v_type := 'account_update';
      v_title := 'تحديث البلاغ | Mise à jour du signalement';
      v_message := 'تم تحديث حالة البلاغ الذي أرسلته إلى: ' || COALESCE(v_new->>'status', 'غير محدد');

    WHEN 'profiles' THEN
      IF TG_OP <> 'UPDATE'
         OR (v_new->>'is_verified' IS NOT DISTINCT FROM v_old->>'is_verified'
         AND v_new->>'is_active' IS NOT DISTINCT FROM v_old->>'is_active') THEN
        RETURN NEW;
      END IF;
      v_user_id := NULLIF(v_new->>'id', '')::uuid;
      v_type := 'account_update';
      v_title := 'تحديث حسابك | Mise à jour de votre compte';
      IF v_new->>'is_verified' IS DISTINCT FROM v_old->>'is_verified' THEN
        v_message := CASE WHEN v_new->>'is_verified' = 'true'
          THEN 'تم توثيق حسابك بنجاح.' ELSE 'تم تغيير حالة توثيق حسابك.' END;
      ELSE
        v_message := CASE WHEN v_new->>'is_active' = 'true'
          THEN 'تم تفعيل حسابك.' ELSE 'تم إيقاف حسابك مؤقتاً.' END;
      END IF;

    WHEN 'subscriptions' THEN
      IF TG_OP <> 'UPDATE' OR v_new->>'status' IS NOT DISTINCT FROM v_old->>'status' THEN RETURN NEW; END IF;
      v_user_id := NULLIF(v_new->>'user_id', '')::uuid;
      v_type := 'subscription_payment';
      v_title := 'تحديث اشتراكك | Mise à jour de votre abonnement';
      v_message := 'تم تحديث حالة اشتراكك إلى: ' || COALESCE(v_new->>'status', 'غير محدد');

    ELSE
      RETURN NEW;
  END CASE;

  IF v_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, title, message, type, related_id, channel, is_read)
    VALUES (v_user_id, v_title, v_message, v_type, v_related_id, 'in_app', false);
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_account_activity() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS notify_account_message ON public.messages;
CREATE TRIGGER notify_account_message AFTER INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.notify_account_activity();

DROP TRIGGER IF EXISTS notify_account_listing_status ON public.listings;
CREATE TRIGGER notify_account_listing_status AFTER UPDATE ON public.listings
FOR EACH ROW EXECUTE FUNCTION public.notify_account_activity();

DROP TRIGGER IF EXISTS notify_account_item_status ON public.items;
CREATE TRIGGER notify_account_item_status AFTER UPDATE ON public.items
FOR EACH ROW EXECUTE FUNCTION public.notify_account_activity();

DROP TRIGGER IF EXISTS notify_account_store_status ON public.stores;
CREATE TRIGGER notify_account_store_status AFTER UPDATE ON public.stores
FOR EACH ROW EXECUTE FUNCTION public.notify_account_activity();

DROP TRIGGER IF EXISTS notify_account_repair_shop_status ON public.repair_shops;
CREATE TRIGGER notify_account_repair_shop_status AFTER UPDATE ON public.repair_shops
FOR EACH ROW EXECUTE FUNCTION public.notify_account_activity();

DROP TRIGGER IF EXISTS notify_account_repair_service_status ON public.repair_services;
CREATE TRIGGER notify_account_repair_service_status AFTER UPDATE ON public.repair_services
FOR EACH ROW EXECUTE FUNCTION public.notify_account_activity();

DROP TRIGGER IF EXISTS notify_account_store_review ON public.store_reviews;
CREATE TRIGGER notify_account_store_review AFTER INSERT ON public.store_reviews
FOR EACH ROW EXECUTE FUNCTION public.notify_account_activity();

DROP TRIGGER IF EXISTS notify_account_ad_campaign_status ON public.ad_campaigns;
CREATE TRIGGER notify_account_ad_campaign_status AFTER UPDATE ON public.ad_campaigns
FOR EACH ROW EXECUTE FUNCTION public.notify_account_activity();

DROP TRIGGER IF EXISTS notify_account_ad_payment_status ON public.ad_payment_submissions;
CREATE TRIGGER notify_account_ad_payment_status AFTER UPDATE ON public.ad_payment_submissions
FOR EACH ROW EXECUTE FUNCTION public.notify_account_activity();

DROP TRIGGER IF EXISTS notify_account_job_application ON public.job_applications;
CREATE TRIGGER notify_account_job_application AFTER INSERT OR UPDATE ON public.job_applications
FOR EACH ROW EXECUTE FUNCTION public.notify_account_activity();

DROP TRIGGER IF EXISTS notify_account_report_status ON public.reports;
CREATE TRIGGER notify_account_report_status AFTER UPDATE ON public.reports
FOR EACH ROW EXECUTE FUNCTION public.notify_account_activity();

DROP TRIGGER IF EXISTS notify_account_profile_status ON public.profiles;
CREATE TRIGGER notify_account_profile_status AFTER UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.notify_account_activity();

DROP TRIGGER IF EXISTS notify_account_subscription_status ON public.subscriptions;
CREATE TRIGGER notify_account_subscription_status AFTER UPDATE ON public.subscriptions
FOR EACH ROW EXECUTE FUNCTION public.notify_account_activity();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'notifications'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';

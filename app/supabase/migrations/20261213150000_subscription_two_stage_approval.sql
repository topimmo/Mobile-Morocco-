-- Two-stage subscription approval: initial acceptance, customer payment, final verification.
BEGIN;

ALTER TABLE public.subscription_requests
  ADD COLUMN IF NOT EXISTS payment_proof_path text,
  ADD COLUMN IF NOT EXISTS payment_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS final_reviewed_at timestamptz;

ALTER TABLE public.subscription_requests
  DROP CONSTRAINT IF EXISTS subscription_requests_status_check;
ALTER TABLE public.subscription_requests
  ADD CONSTRAINT subscription_requests_status_check
  CHECK (status IN ('pending','awaiting_payment','payment_submitted','approved','rejected','cancelled'));

DROP INDEX IF EXISTS public.idx_subscription_requests_one_pending_per_owner;
CREATE UNIQUE INDEX IF NOT EXISTS idx_subscription_requests_one_open_per_owner
  ON public.subscription_requests (user_id)
  WHERE status IN ('pending','awaiting_payment','payment_submitted');

CREATE INDEX IF NOT EXISTS idx_subscription_requests_workflow
  ON public.subscription_requests (status, requested_at DESC);

-- Reuse the existing private proof bucket and its owner/admin storage policies.
-- The existing bucket accepts paths: <user_uuid>/<request_uuid>/proof.<ext>.
DROP POLICY IF EXISTS subscription_payment_proof_owner_update ON storage.objects;
CREATE POLICY subscription_payment_proof_owner_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'commercial-ad-payment-proofs' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)
  WITH CHECK (bucket_id = 'commercial-ad-payment-proofs' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE OR REPLACE FUNCTION public.review_subscription_request(
  p_request_id uuid,
  p_decision text,
  p_admin_note text DEFAULT NULL,
  p_payment_confirmed boolean DEFAULT false,
  p_payment_reference text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.subscription_requests%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF p_decision NOT IN ('approve','reject') THEN
    RAISE EXCEPTION 'invalid_decision' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_request
  FROM public.subscription_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND OR v_request.status <> 'pending' THEN
    RAISE EXCEPTION 'request_not_pending' USING ERRCODE = 'P0002';
  END IF;

  IF p_decision = 'approve' THEN
    UPDATE public.subscription_requests
    SET status = 'awaiting_payment',
        reviewed_at = now(),
        reviewed_by = auth.uid(),
        admin_note = NULLIF(btrim(p_admin_note), '')
    WHERE id = p_request_id;

    INSERT INTO public.notifications (user_id,title,message,type,related_id,channel)
    VALUES (
      v_request.user_id,
      'تمت الموافقة المبدئية على طلب الاشتراك',
      'تم قبول طلبك مبدئياً. يرجى إتمام الأداء وإرسال إثبات التحويل من صفحة الاشتراك. لن يتم تفعيل الباقة قبل التحقق النهائي.',
      'subscription_payment_required',
      p_request_id::text,
      'in_app'
    );
  ELSE
    UPDATE public.subscription_requests
    SET status = 'rejected',
        reviewed_at = now(),
        reviewed_by = auth.uid(),
        admin_note = NULLIF(btrim(p_admin_note), '')
    WHERE id = p_request_id;

    INSERT INTO public.notifications (user_id,title,message,type,related_id,channel)
    VALUES (
      v_request.user_id,
      'تم رفض طلب الاشتراك',
      COALESCE(NULLIF(btrim(p_admin_note), ''), 'تعذر قبول طلب الاشتراك. يرجى التواصل مع الإدارة.'),
      'subscription_rejected',
      p_request_id::text,
      'in_app'
    );
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_subscription_payment(
  p_request_id uuid,
  p_payment_reference text,
  p_payment_proof_path text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.subscription_requests%ROWTYPE;
  v_expected_prefix text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF p_payment_proof_path IS NULL OR length(btrim(p_payment_proof_path)) > 500 THEN
    RAISE EXCEPTION 'payment_proof_required' USING ERRCODE = '22023';
  END IF;

  v_expected_prefix := auth.uid()::text || '/' || p_request_id::text || '/proof.';
  IF p_payment_proof_path !~* ('^' || auth.uid()::text || '/' || p_request_id::text || '/proof\\.(jpg|jpeg|png|webp|pdf)
    RAISE EXCEPTION 'invalid_payment_proof_path' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_request
  FROM public.subscription_requests
  WHERE id = p_request_id AND user_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND OR v_request.status <> 'awaiting_payment' THEN
    RAISE EXCEPTION 'request_not_awaiting_payment' USING ERRCODE = 'P0002';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'commercial-ad-payment-proofs' AND name = p_payment_proof_path) THEN
    RAISE EXCEPTION 'payment_proof_not_found' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.subscription_requests
  SET status = 'payment_submitted',
      payment_reference = NULLIF(btrim(p_payment_reference), ''),
      payment_proof_path = p_payment_proof_path,
      payment_submitted_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.notifications (user_id,title,message,type,related_id,channel)
  SELECT profile.id,
         'إثبات أداء جديد في انتظار المراجعة',
         'أرسل صاحب الطلب إثبات الأداء. يرجى التحقق منه قبل الموافقة النهائية.',
         'subscription_payment_submitted',
         p_request_id::text,
         'in_app'
  FROM public.profiles profile
  WHERE profile.is_admin = true OR profile.role = 'admin';
END;
$function$;

CREATE OR REPLACE FUNCTION public.finalize_subscription_request(
  p_request_id uuid,
  p_decision text,
  p_admin_note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.subscription_requests%ROWTYPE;
  v_plan public.subscription_plans%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF p_decision NOT IN ('approve','reject') THEN
    RAISE EXCEPTION 'invalid_decision' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_request
  FROM public.subscription_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND OR v_request.status <> 'payment_submitted' OR v_request.payment_proof_path IS NULL THEN
    RAISE EXCEPTION 'payment_proof_not_submitted' USING ERRCODE = 'P0002';
  END IF;

  IF p_decision = 'approve' THEN
    SELECT * INTO v_plan
    FROM public.subscription_plans
    WHERE id = v_request.plan_id AND is_active = true AND id <> 'free';
    IF NOT FOUND OR NOT (v_request.user_type = ANY(v_plan.eligible_user_types)) THEN
      RAISE EXCEPTION 'plan_not_available' USING ERRCODE = '22023';
    END IF;

    UPDATE public.subscriptions
    SET status = 'expired', end_date = now(), expires_at = now(), updated_at = now()
    WHERE user_id = v_request.user_id AND status = 'active';

    INSERT INTO public.subscriptions
      (user_id,plan_id,plan_type,status,start_date,end_date,payment_method,expires_at)
    VALUES
      (v_request.user_id,v_request.plan_id,v_request.plan_id,'active',
       now(),now() + interval '30 days','manual',now() + interval '30 days');

    UPDATE public.subscription_requests
    SET status = 'approved', payment_confirmed = true,
        reviewed_at = now(), final_reviewed_at = now(),
        reviewed_by = auth.uid(),
        admin_note = COALESCE(NULLIF(btrim(p_admin_note), ''), admin_note)
    WHERE id = p_request_id;

    INSERT INTO public.notifications (user_id,title,message,type,related_id,channel)
    VALUES (v_request.user_id,'تمت الموافقة النهائية على اشتراكك',
      'تم التحقق من الأداء وتفعيل باقتك بنجاح لمدة 30 يوماً.',
      'subscription_activated',p_request_id::text,'in_app');
  ELSE
    UPDATE public.subscription_requests
    SET status = 'rejected', payment_confirmed = false,
        final_reviewed_at = now(), reviewed_by = auth.uid(),
        admin_note = NULLIF(btrim(p_admin_note), '')
    WHERE id = p_request_id;

    INSERT INTO public.notifications (user_id,title,message,type,related_id,channel)
    VALUES (v_request.user_id,'لم يتم قبول إثبات الأداء',
      COALESCE(NULLIF(btrim(p_admin_note), ''),'يرجى مراجعة إثبات الأداء والتواصل مع الإدارة.'),
      'subscription_payment_rejected',p_request_id::text,'in_app');
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.review_subscription_request(uuid,text,text,boolean,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_subscription_payment(uuid,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.finalize_subscription_request(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_subscription_request(uuid,text,text,boolean,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_subscription_payment(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_subscription_request(uuid,text,text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
) THEN
    RAISE EXCEPTION 'invalid_payment_proof_path' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_request
  FROM public.subscription_requests
  WHERE id = p_request_id AND user_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND OR v_request.status <> 'awaiting_payment' THEN
    RAISE EXCEPTION 'request_not_awaiting_payment' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.subscription_requests
  SET status = 'payment_submitted',
      payment_reference = NULLIF(btrim(p_payment_reference), ''),
      payment_proof_path = p_payment_proof_path,
      payment_submitted_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.notifications (user_id,title,message,type,related_id,channel)
  SELECT profile.id,
         'إثبات أداء جديد في انتظار المراجعة',
         'أرسل صاحب الطلب إثبات الأداء. يرجى التحقق منه قبل الموافقة النهائية.',
         'subscription_payment_submitted',
         p_request_id::text,
         'in_app'
  FROM public.profiles profile
  WHERE profile.is_admin = true OR profile.role = 'admin';
END;
$function$;

CREATE OR REPLACE FUNCTION public.finalize_subscription_request(
  p_request_id uuid,
  p_decision text,
  p_admin_note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_request public.subscription_requests%ROWTYPE;
  v_plan public.subscription_plans%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF p_decision NOT IN ('approve','reject') THEN
    RAISE EXCEPTION 'invalid_decision' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_request
  FROM public.subscription_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND OR v_request.status <> 'payment_submitted' OR v_request.payment_proof_path IS NULL THEN
    RAISE EXCEPTION 'payment_proof_not_submitted' USING ERRCODE = 'P0002';
  END IF;

  IF p_decision = 'approve' THEN
    SELECT * INTO v_plan
    FROM public.subscription_plans
    WHERE id = v_request.plan_id AND is_active = true AND id <> 'free';
    IF NOT FOUND OR NOT (v_request.user_type = ANY(v_plan.eligible_user_types)) THEN
      RAISE EXCEPTION 'plan_not_available' USING ERRCODE = '22023';
    END IF;

    UPDATE public.subscriptions
    SET status = 'expired', end_date = now(), expires_at = now(), updated_at = now()
    WHERE user_id = v_request.user_id AND status = 'active';

    INSERT INTO public.subscriptions
      (user_id,plan_id,plan_type,status,start_date,end_date,payment_method,expires_at)
    VALUES
      (v_request.user_id,v_request.plan_id,v_request.plan_id,'active',
       now(),now() + interval '30 days','manual',now() + interval '30 days');

    UPDATE public.subscription_requests
    SET status = 'approved', payment_confirmed = true,
        reviewed_at = now(), final_reviewed_at = now(),
        reviewed_by = auth.uid(),
        admin_note = COALESCE(NULLIF(btrim(p_admin_note), ''), admin_note)
    WHERE id = p_request_id;

    INSERT INTO public.notifications (user_id,title,message,type,related_id,channel)
    VALUES (v_request.user_id,'تمت الموافقة النهائية على اشتراكك',
      'تم التحقق من الأداء وتفعيل باقتك بنجاح لمدة 30 يوماً.',
      'subscription_activated',p_request_id::text,'in_app');
  ELSE
    UPDATE public.subscription_requests
    SET status = 'rejected', payment_confirmed = false,
        final_reviewed_at = now(), reviewed_by = auth.uid(),
        admin_note = NULLIF(btrim(p_admin_note), '')
    WHERE id = p_request_id;

    INSERT INTO public.notifications (user_id,title,message,type,related_id,channel)
    VALUES (v_request.user_id,'لم يتم قبول إثبات الأداء',
      COALESCE(NULLIF(btrim(p_admin_note), ''),'يرجى مراجعة إثبات الأداء والتواصل مع الإدارة.'),
      'subscription_payment_rejected',p_request_id::text,'in_app');
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.review_subscription_request(uuid,text,text,boolean,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_subscription_payment(uuid,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.finalize_subscription_request(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_subscription_request(uuid,text,text,boolean,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_subscription_payment(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_subscription_request(uuid,text,text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;

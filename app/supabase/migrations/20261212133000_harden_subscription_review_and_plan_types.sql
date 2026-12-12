-- Harden upgrade request ownership and admin review; align paid plan IDs with subscriptions.
BEGIN;
ALTER TABLE public.subscriptions
 DROP CONSTRAINT IF EXISTS subscriptions_plan_type_check;
ALTER TABLE public.subscriptions
 ADD CONSTRAINT subscriptions_plan_type_check
 CHECK (plan_type IN ('free','standard','professional','starter','pro','business'));

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.subscriptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.subscriptions TO authenticated;

ALTER TABLE public.subscription_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS subscription_requests_owner_read ON public.subscription_requests;
CREATE POLICY subscription_requests_owner_read
 ON public.subscription_requests FOR SELECT TO authenticated
 USING ((select auth.uid()) = user_id OR (select public.is_admin()));

DROP POLICY IF EXISTS subscription_requests_owner_insert ON public.subscription_requests;
CREATE POLICY subscription_requests_owner_insert
 ON public.subscription_requests FOR INSERT TO authenticated
 WITH CHECK (
  (select auth.uid()) = user_id AND status='pending'
  AND reviewed_at IS NULL AND reviewed_by IS NULL AND admin_note IS NULL
  AND payment_confirmed=false AND payment_reference IS NULL
  AND EXISTS (SELECT 1 FROM public.profiles p
    WHERE p.id=(select auth.uid()) AND p.user_type=subscription_requests.user_type)
  AND EXISTS (SELECT 1 FROM public.subscription_plans sp
    WHERE sp.id=subscription_requests.plan_id AND sp.is_active=true
      AND sp.id <> 'free'
      AND subscription_requests.user_type=ANY(sp.eligible_user_types))
 );
GRANT SELECT,INSERT ON public.subscription_requests TO authenticated;
REVOKE ALL ON public.subscription_requests FROM anon;
GRANT SELECT ON public.subscription_plans TO anon,authenticated;

CREATE OR REPLACE FUNCTION public.review_subscription_request(
 p_request_id uuid,p_decision text,p_admin_note text DEFAULT NULL,
 p_payment_confirmed boolean DEFAULT false,p_payment_reference text DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
 v_request public.subscription_requests%ROWTYPE;
 v_plan public.subscription_plans%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_admin() THEN
  RAISE EXCEPTION 'not_authorized' USING ERRCODE='42501';
 END IF;
 IF p_decision NOT IN ('approve','reject') THEN
  RAISE EXCEPTION 'invalid_decision' USING ERRCODE='22023';
 END IF;
 SELECT * INTO v_request FROM public.subscription_requests
 WHERE id=p_request_id FOR UPDATE;
 IF NOT FOUND OR v_request.status <> 'pending' THEN
  RAISE EXCEPTION 'request_not_pending' USING ERRCODE='P0002';
 END IF;
 IF p_decision='approve' THEN
  IF p_payment_confirmed IS DISTINCT FROM true THEN
   RAISE EXCEPTION 'payment_confirmation_required' USING ERRCODE='22023';
  END IF;
  SELECT * INTO v_plan FROM public.subscription_plans
  WHERE id=v_request.plan_id AND is_active=true AND id <> 'free';
  IF NOT FOUND OR NOT (v_request.user_type = ANY(v_plan.eligible_user_types)) THEN
   RAISE EXCEPTION 'plan_not_available' USING ERRCODE='22023';
  END IF;
  UPDATE public.subscriptions SET status='expired',end_date=now(),expires_at=now(),updated_at=now()
   WHERE user_id=v_request.user_id AND status='active';
  INSERT INTO public.subscriptions
   (user_id,plan_id,plan_type,status,start_date,end_date,payment_method,expires_at)
  VALUES
   (v_request.user_id,v_request.plan_id,v_request.plan_id,'active',now(),
    now()+interval '30 days','manual',now()+interval '30 days');
  UPDATE public.subscription_requests SET status='approved',reviewed_at=now(),
   reviewed_by=auth.uid(),admin_note=p_admin_note,payment_confirmed=true,
   payment_reference=NULLIF(btrim(p_payment_reference),'')
   WHERE id=p_request_id;
 ELSE
  UPDATE public.subscription_requests SET status='rejected',reviewed_at=now(),
   reviewed_by=auth.uid(),admin_note=p_admin_note WHERE id=p_request_id;
 END IF;
END;
$function$;
REVOKE ALL ON FUNCTION public.review_subscription_request(uuid,text,text,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_subscription_request(uuid,text,text,boolean,text) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
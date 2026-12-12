-- Least-privilege API grants verified against the live RLS policies.
-- This migration is additive to row-level policies: grants decide which
-- operations a role may attempt; RLS continues to decide which rows it may touch.
BEGIN;

REVOKE ALL PRIVILEGES ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;

REVOKE ALL PRIVILEGES ON TABLE public.messages FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.messages TO authenticated;
GRANT UPDATE (is_read) ON TABLE public.messages TO authenticated;

REVOKE ALL PRIVILEGES ON TABLE public.ad_campaigns FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.ad_campaigns TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ad_campaigns TO authenticated;

REVOKE ALL PRIVILEGES ON TABLE public.ad_events FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.ad_events TO anon;
GRANT SELECT, INSERT ON TABLE public.ad_events TO authenticated;

-- Payment submission is performed by the private SECURITY DEFINER RPC,
-- which validates ownership and the uploaded private proof object.
REVOKE ALL PRIVILEGES ON TABLE public.ad_payment_submissions FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.ad_payment_submissions TO authenticated;

REVOKE ALL PRIVILEGES ON TABLE public.subscription_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.subscription_requests TO authenticated;

REVOKE ALL PRIVILEGES ON TABLE public.subscriptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.subscriptions TO authenticated;

CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated;
ALTER FUNCTION public.review_subscription_request(uuid,text,text,boolean,text) SET SCHEMA private;

-- Exposed wrapper is invoker-rights only; the private implementation checks
-- auth.uid() and public.is_admin() before modifying subscriptions.
CREATE OR REPLACE FUNCTION public.review_subscription_request(
 p_request_id uuid,
 p_decision text,
 p_admin_note text DEFAULT NULL,
 p_payment_confirmed boolean DEFAULT false,
 p_payment_reference text DEFAULT NULL
)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $wrapper$
 SELECT private.review_subscription_request(
  p_request_id,p_decision,p_admin_note,p_payment_confirmed,p_payment_reference
 );
$wrapper$;

REVOKE ALL ON FUNCTION public.review_subscription_request(uuid,text,text,boolean,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_subscription_request(uuid,text,text,boolean,text) TO authenticated;

REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;

COMMIT;
NOTIFY pgrst,'reload schema';
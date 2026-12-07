# Commercial campaign workflow — implementation status

This workflow is implemented in the isolated branch only. It is not enabled on production.

## Advertiser workspace
- New separate "Commercial campaigns" dashboard view; existing ordinary "Publicités / الإعلانات" workflow remains unchanged.
- Fixed-price requests in MAD only; CPM is not offered.
- Advertisers can select only inventory already verified and enabled for sale by an administrator.
- Only existing top/bottom placements are selectable. The database RPC verifies that exactly one matching inventory row is active, sales-enabled and administrator-verified.
- Advertiser supplies HTTPS creative and destination URLs, a requested booking period, fixed amount and proof of manual bank transfer.
- Proof files are intended for a private Storage bucket; only JPG, PNG and PDF up to 10 MB are accepted.
- Campaign and booking submission is delegated to a single transaction RPC so concurrent requests cannot both reserve the same inventory/date range.

## Administrator workspace
- New separate tab in /admin, distinct from ordinary ad management.
- Lists only existing banner slots; an administrator can verify and enable one existing active slot per page/position for sale, or disable sales. This does not create or resize placements.
- Lists commercial campaigns and their booking records.
- Provides separate actions for creative approval, booking approval, payment verification and final publication approval.
- Payment proof is opened using a short-lived signed URL from the private bucket.
- Approval timestamps remain on the public campaign/booking/inventory rows; authenticated administrator IDs are captured atomically by private database triggers in `private.commercial_ad_admin_audit` and are not exposed through public table reads.
- Final publication is disabled until creative, booking and payment approval timestamps/state are all present; actor identities remain private.

## Database draft dependencies
Apply only after review in a non-production environment, in this order:
1. commercial-ad-event-hardening.sql.draft
2. commercial-ad-submission-and-payment-storage.sql.draft

The second draft creates a private payment-proof bucket, owner/admin storage policies and submit_commercial_ad_booking. The RPC also confirms that the proof object exists in the bucket and is owned by the authenticated advertiser before reserving inventory. The RPC is SECURITY DEFINER because it must lock and check shared inventory across advertiser RLS boundaries; it checks auth.uid(), verifies an active advertiser profile, limits execution to authenticated, revokes PUBLIC/anon execution, sets a fixed search path, and performs campaign plus booking inserts in one transaction. Review this function and its policies carefully before applying.

## Not ready for activation
- No SQL draft has been applied to Supabase.
- No Storage bucket or policies have been created in production.
- No Edge Function has been deployed.
- Do not set VITE_COMMERCIAL_AD_EDGE_ENABLED, COMMERCIAL_ADS_ENABLED, or COMMERCIAL_AD_EVENTS_ENABLED.
- Event ingestion stays disabled until distributed rate limiting, fraud controls, transactional aggregation, reconciliation and integration/load tests are complete.
- CPM remains unavailable.

## Regression boundaries
- Ordinary ads table, legacy advertiser manager, AdSense fallback, legacy counter RPCs and existing placement wrappers are not modified by this workflow.
- No new placement is introduced; inventory must already exist and be separately verified as sellable.

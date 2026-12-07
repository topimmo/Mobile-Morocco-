# Commercial advertiser submission and inventory test plan

Status: test plan for the SQL draft only. No production changes.

## Advertiser identity and proof ownership
- Anonymous callers cannot execute submit_commercial_ad_booking.
- Authenticated non-advertiser, inactive advertiser (`is_active=false`), and advertiser profiles with a NULL active flag are rejected (fail closed).
- The SECURITY DEFINER submission RPC uses only `pg_catalog` as its search path; all application objects are schema-qualified, and execution is denied to PUBLIC and anon.
- Advertiser cannot submit a proof path outside their own UUID/campaign UUID prefix.
- RPC rejects a missing proof object, a proof owned by another user, or an object outside the commercial-ad-payment-proofs bucket.
- Private proof bucket is not publicly readable; owner can upload/read only their own prefix; admin can read for verification; anonymous users cannot read or upload.

## Inventory verification
- Reject if no matching page/slot exists.
- Reject inactive, non-sales-enabled, unverified or unverifiable inventory.
- Reject duplicate eligible inventory rows for the same page/slot.
- Apply the partial unique index on `(page, slot) WHERE sales_enabled IS TRUE`; verify a second sellable row for the same page/slot is rejected by PostgreSQL even when two admins submit concurrently.
- Before creating that index, run a duplicate preflight query; if duplicate sellable rows exist, stop and reconcile them rather than silently choosing one.
- Verify only existing banner_slots rows; no new placements or dimensions are created.
- Verify disabling sales makes the slot unavailable to new booking submissions and delivery.

## Booking and transaction integrity
- Accept only top/bottom slots and supported existing page values.
- Reject invalid dates, past start dates, empty/invalid HTTPS URLs, credential-bearing URLs, and non-positive fixed amounts.
- Reject overlapping pending holds that have not expired, confirmed bookings, and active legacy bookings.
- Ignore expired pending holds when checking availability.
- Two concurrent submissions for the same page/slot/date range serialize on the inventory row; exactly one may reserve the overlapping interval.
- Campaign and booking rows are committed together or neither is committed.
- Failed booking insert rolls back the campaign insert.
- Hold expiry is set on new pending bookings; admin confirmation changes status to confirmed and clears the hold expiry.

## Admin workflow
- Only is_admin() can enable/disable sellable inventory or update campaigns/bookings through existing admin-all RLS policies.
- Only active inventory with both desktop/mobile sizes can be enabled for sale.
- Only one inventory row per page/slot may be sales-enabled.
- Admin approval timestamps are stored on commercial rows; private triggers capture authenticated actor IDs atomically in `private.commercial_ad_admin_audit`. Verify anon/public cannot query the private schema or table.
- Payment cannot be verified until the private proof is readable by an admin.
- Final publication requires confirmed booking, approved creative, verified payment, fixed pricing, and valid campaign schedule.
- Expired holds cannot be approved.

## Release gate
Do not apply the draft to production until all tests pass in a non-production Supabase project, policies are inspected with pg_policies, and rollback/recovery steps are documented.

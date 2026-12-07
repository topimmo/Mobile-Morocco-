# Commercial Ad Event Ingestion — Test Plan

Status: implementation gate; no production changes.

## Eligibility tests
- Reject a slot unless it is active, sales-enabled and verified by an administrator.
- Reject slot when inactive, not sales-enabled, or not verified.
- Reject booking outside its date range, cancelled, expired hold, or missing approval timestamp.
- Reject campaign unless creative approval is recorded, payment verification timestamp exists, final publication approval timestamp exists, fixed pricing is used, and current server time is within schedule.
- Reject when campaign is paused/completed. Delivery-cap enforcement is not implemented and must be added transactionally before cap-based campaigns are supported.
- Confirm no eligible campaign returns an empty response (no placeholder dimensions).

## Administrator audit and booking approval tests
- A single inventory UPDATE that changes sale availability, verification and activation writes one audit row for each actual transition.
- A single campaign UPDATE that changes creative approval, payment verification, publication and fixed price writes every applicable audit action; no transition is hidden by branch priority.
- Revoking creative/payment approval and unpublishing each create their own audit entry.
- Missing, inactive or non-admin auth identity cannot perform tracked approval updates.
- A pending booking with a missing or expired hold cannot be confirmed, including when the client attempts to clear hold_expires_at in the same UPDATE.
- Audit records are written in the same transaction and roll back if the business update fails.

## Token and replay tests
- Reject malformed token, invalid HMAC, expired token, unsupported event type and wrong slot/campaign binding.
- Reject a token after payment reversal, pause, cancellation or schedule expiry by rechecking database eligibility at ingestion time.
- Submit the same event key twice; only one event may be accepted.
- Submit duplicate requests concurrently; aggregate count must increase exactly once.
- Reject rate-limit violations without exposing internal fraud signals.

## Data integrity tests
- Client cannot provide authoritative timestamps, IP, event key, validation state, source or aggregate totals.
- Server creates the event key and timestamp.
- Aggregate counters can be rebuilt from accepted, deduplicated events.
- Failed aggregate update is recoverable and does not duplicate the event.

## Regression tests
- Legacy ads still use their existing counter RPCs.
- Existing ordinary ads, placement order, ranking, responsive dimensions, labels and layout remain unchanged.
- Commercial endpoint timeout/database failure/missing creative renders no commercial element and does not interrupt ordinary ads or page rendering.
- No new placement, wrapper, reserved blank space or layout shift.

## Release gate
Do not remove public ad_events INSERT or tighten public campaign/booking reads until:
1. The trusted Edge Function is deployed and verified.
2. All commercial frontend event writers have switched to it.
3. Integration tests pass against a non-production environment.
4. A rollback plan is reviewed.

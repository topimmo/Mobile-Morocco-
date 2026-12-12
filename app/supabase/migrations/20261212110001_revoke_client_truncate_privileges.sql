-- Remove table-wide TRUNCATE access from API roles.
-- RLS policies do not constrain TRUNCATE; row-level policies and CRUD grants remain unchanged.
-- Apply only after reviewing the exact production grants and confirming the application
-- does not intentionally expose table-wide truncation to client roles.

begin;

revoke truncate on table
  public.ad_bookings,
  public.ad_campaigns,
  public.ad_events,
  public.subscriptions
from public, anon, authenticated;

commit;

-- Commercial banner pricing follows the agreed enterprise multiplier (x5).
-- Only active packages are changed; campaign records and historical bookings remain untouched.
begin;
update public.ad_pricing_packages
set price_mad = round(price_mad * 5, 2)
where is_active = true;
commit;

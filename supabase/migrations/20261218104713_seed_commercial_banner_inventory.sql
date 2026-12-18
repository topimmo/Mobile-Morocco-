-- Seed fixed commercial banner inventory for the pages that render BannerSlot.
-- Every newly created position is active in layout but NOT enabled for sale.
-- Sales remain disabled until the administrator enters verified bank instructions
-- and explicitly enables each placement in the admin dashboard.

begin;

insert into public.banner_slots
  (page, slot, desktop_sizes, mobile_sizes, is_active, sales_enabled)
values
  ('category', 'top', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('listings', 'top', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('item_details', 'top', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('category', 'bottom', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('listings', 'bottom', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('item_details', 'bottom', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('stores', 'bottom', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('store_details', 'bottom', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('repair_shops', 'bottom', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('services', 'bottom', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('phones', 'bottom', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('computers', 'bottom', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('computer-parts', 'bottom', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('spare_parts', 'bottom', array['970x250','728x90'], array['320x100','320x50'], true, false),
  ('equipment', 'bottom', array['970x250','728x90'], array['320x100','320x50'], true, false)
on conflict (page, slot) do update
set desktop_sizes = excluded.desktop_sizes,
    mobile_sizes = excluded.mobile_sizes;

commit;

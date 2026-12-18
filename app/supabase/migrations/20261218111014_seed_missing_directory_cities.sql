insert into public.cities(name_fr, name_ar, slug)
values
  ('Essaouira', 'الصويرة', 'essaouira'),
  ('Ouarzazate', 'ورزازات', 'ouarzazate'),
  ('Tiznit', 'تيزنيت', 'tiznit'),
  ('Errachidia', 'الرشيدية', 'errachidia'),
  ('Taroudant', 'تارودانت', 'taroudant'),
  ('Laayoune', 'العيون', 'laayoune'),
  ('Safi', 'آسفي', 'safi'),
  ('Guelmim', 'كلميم', 'guelmim'),
  ('Tinghir', 'تنغير', 'tinghir'),
  ('Taza', 'تازة', 'taza'),
  ('Khouribga', 'خريبكة', 'khouribga'),
  ('Dakhla', 'الداخلة', 'dakhla'),
  ('Inezgane', 'إنزكان', 'inezgane')
on conflict (slug) do nothing;

update public.stores s
set city_id = c.id
from public.cities c
where s.city_id is null
  and (
    lower(btrim(s.address_fr)) = lower(btrim(c.name_fr))
    or lower(btrim(s.address_fr)) = lower(btrim(c.slug))
    or (lower(btrim(s.address_fr)) = 'inzegane' and c.slug = 'inezgane')
    or (lower(btrim(s.address_fr)) = 'beni mellal' and c.slug = 'beni-mellal')
  );

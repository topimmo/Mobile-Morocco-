REVOKE ALL ON TABLE public.store_branches FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.store_branches TO authenticated;
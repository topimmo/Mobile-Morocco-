-- Ensure inbox realtime delivery and prevent clients from changing message payloads.
BEGIN;
REVOKE UPDATE ON TABLE public.messages FROM PUBLIC, anon, authenticated;
GRANT UPDATE (is_read) ON TABLE public.messages TO authenticated;
DO $$
BEGIN
 IF NOT EXISTS (
  SELECT 1 FROM pg_publication_tables
  WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='messages'
 ) THEN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
 END IF;
END $$;
COMMIT;
NOTIFY pgrst,'reload schema';
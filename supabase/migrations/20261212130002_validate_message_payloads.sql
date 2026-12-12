-- Enforce message validation at the database boundary as well as in the client.
BEGIN;
ALTER TABLE public.messages
 DROP CONSTRAINT IF EXISTS messages_content_length_check;
ALTER TABLE public.messages
 ADD CONSTRAINT messages_content_length_check
 CHECK (char_length(btrim(content)) BETWEEN 1 AND 5000) NOT VALID;
ALTER TABLE public.messages VALIDATE CONSTRAINT messages_content_length_check;
ALTER TABLE public.messages
 DROP CONSTRAINT IF EXISTS messages_distinct_participants_check;
ALTER TABLE public.messages
 ADD CONSTRAINT messages_distinct_participants_check
 CHECK (sender_id <> receiver_id) NOT VALID;
ALTER TABLE public.messages VALIDATE CONSTRAINT messages_distinct_participants_check;
CREATE INDEX IF NOT EXISTS messages_receiver_unread_created_idx
 ON public.messages(receiver_id, created_at DESC) WHERE is_read = false;
COMMIT;
NOTIFY pgrst, 'reload schema';
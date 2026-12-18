ALTER TABLE public.newsletter_subscribers
  ADD COLUMN IF NOT EXISTS confirm_token_hash text,
  ADD COLUMN IF NOT EXISTS confirm_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS newsletter_subscribers_confirm_token_hash_key
  ON public.newsletter_subscribers (confirm_token_hash)
  WHERE confirm_token_hash IS NOT NULL;

ALTER TABLE public.newsletter_subscribers
  DROP CONSTRAINT newsletter_subscribers_status_check;
ALTER TABLE public.newsletter_subscribers
  ADD CONSTRAINT newsletter_subscribers_status_check
  CHECK (status = ANY (ARRAY['pending'::text, 'active'::text, 'unsubscribed'::text]));

-- Sign-up goes only through the server, which requires email confirmation.
DROP POLICY IF EXISTS "Anyone can subscribe with valid email" ON public.newsletter_subscribers;
REVOKE INSERT ON public.newsletter_subscribers FROM anon, authenticated;
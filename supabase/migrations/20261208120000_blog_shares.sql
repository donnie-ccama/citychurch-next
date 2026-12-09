-- Blog post shares from the share buttons. They used to go to a Google Sheet.
-- No RLS policies: only server code using the service role key writes here.

CREATE TABLE IF NOT EXISTS public.blog_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL,
  platform text NOT NULL,
  handle text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.blog_shares ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS booking_override_reason text NULL;
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS booking_override_at timestamptz NULL;
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS needs_confirmation boolean NOT NULL DEFAULT false;
ALTER TABLE public.proposals ADD COLUMN IF NOT EXISTS template_v2 boolean NOT NULL DEFAULT false;
ALTER TABLE public.proposals ADD COLUMN IF NOT EXISTS castle_invitation boolean NOT NULL DEFAULT false;
ALTER TABLE public.proposals ADD COLUMN IF NOT EXISTS hold_mode text NOT NULL DEFAULT 'auto' CHECK (hold_mode IN ('auto','standard','competing','off'));
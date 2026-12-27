-- Host mailing address collected at proposal signing, so White Rabbit can send a letter.
-- Nullable, so older signings and older signing requests stay valid.
ALTER TABLE public.signed_agreements
  ADD COLUMN IF NOT EXISTS mailing_street text,
  ADD COLUMN IF NOT EXISTS mailing_apt text,
  ADD COLUMN IF NOT EXISTS mailing_city text,
  ADD COLUMN IF NOT EXISTS mailing_state text,
  ADD COLUMN IF NOT EXISTS mailing_zip text;

ALTER TABLE public.signed_agreements
  ADD COLUMN IF NOT EXISTS day_of_arrival_time text,
  ADD COLUMN IF NOT EXISTS day_of_contact_name text,
  ADD COLUMN IF NOT EXISTS day_of_contact_phone text,
  ADD COLUMN IF NOT EXISTS day_of_parking_notes text;
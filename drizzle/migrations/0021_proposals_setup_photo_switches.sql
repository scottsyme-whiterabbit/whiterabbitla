ALTER TABLE public.proposals
  ADD COLUMN IF NOT EXISTS show_curtain boolean,
  ADD COLUMN IF NOT EXISTS show_table boolean;
COMMENT ON COLUMN public.proposals.show_curtain IS 'Your Setup curtain photo. NULL follows the package, true forces on, false forces off.';
COMMENT ON COLUMN public.proposals.show_table IS 'Your Setup cocktail table photo. NULL follows the package, true forces on, false forces off.';
ALTER TABLE public.profiles
  ADD COLUMN space_name text CHECK (space_name IS NULL OR char_length(space_name) <= 24),
  ADD COLUMN space_tagline text CHECK (space_tagline IS NULL OR char_length(space_tagline) <= 80);
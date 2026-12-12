ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS skin text NOT NULL DEFAULT 'default',
  ADD COLUMN IF NOT EXISTS theme_mode text NOT NULL DEFAULT 'white';
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_theme_mode_check CHECK (theme_mode IN ('white','offwhite','night','system'));
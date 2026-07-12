-- Applied manually via the Supabase website.
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS assigned_rep uuid REFERENCES auth.users(id);

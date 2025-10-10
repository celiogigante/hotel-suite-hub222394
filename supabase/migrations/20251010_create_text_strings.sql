-- Create table to store classified text strings for hotels

CREATE TABLE IF NOT EXISTS public.text_strings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL,
  key text NOT NULL,
  type text NOT NULL,
  component_path text,
  locale text DEFAULT 'pt',
  content text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS text_strings_hotel_key_locale_idx
  ON public.text_strings (hotel_id, key, locale);

-- Optional: Keep updated_at in sync
CREATE OR REPLACE FUNCTION public.trigger_update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_timestamp_text_strings ON public.text_strings;
CREATE TRIGGER set_timestamp_text_strings
BEFORE UPDATE ON public.text_strings
FOR EACH ROW EXECUTE PROCEDURE public.trigger_update_timestamp();

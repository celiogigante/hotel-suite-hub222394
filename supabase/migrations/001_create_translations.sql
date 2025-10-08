-- Migration: create translations table

CREATE TABLE IF NOT EXISTS public.translations (
  id bigserial PRIMARY KEY,
  namespace text NOT NULL DEFAULT 'default',
  key text NOT NULL,
  locale text NOT NULL,
  value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Ensure we can upsert uniquely by namespace+key+locale
CREATE UNIQUE INDEX IF NOT EXISTS translations_unique_idx ON public.translations (namespace, key, locale);

-- Trigger to update updated_at on row change
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS translations_touch_updated_at ON public.translations;
CREATE TRIGGER translations_touch_updated_at
BEFORE UPDATE ON public.translations
FOR EACH ROW
EXECUTE FUNCTION public.touch_updated_at();

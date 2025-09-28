-- Enable row level security and allow authenticated users to insert/update/delete home_room_cards
DO $$
BEGIN
  BEGIN
    ALTER TABLE public.home_room_cards ENABLE ROW LEVEL SECURITY;
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'Table public.home_room_cards does not exist.';
  WHEN others THEN
    -- ignore
  END;

  BEGIN
    CREATE POLICY allow_authenticated_insert ON public.home_room_cards
      FOR INSERT
      USING (auth.uid() IS NOT NULL)
      WITH CHECK (auth.uid() IS NOT NULL);
  EXCEPTION WHEN duplicate_object THEN
    -- policy already exists
  WHEN undefined_table THEN
    RAISE NOTICE 'Table public.home_room_cards does not exist.';
  WHEN others THEN
    -- ignore
  END;

  BEGIN
    CREATE POLICY allow_authenticated_update ON public.home_room_cards
      FOR UPDATE
      USING (auth.uid() IS NOT NULL);
  EXCEPTION WHEN duplicate_object THEN
    -- policy already exists
  WHEN undefined_table THEN
    RAISE NOTICE 'Table public.home_room_cards does not exist.';
  WHEN others THEN
    -- ignore
  END;

  BEGIN
    CREATE POLICY allow_authenticated_delete ON public.home_room_cards
      FOR DELETE
      USING (auth.uid() IS NOT NULL);
  EXCEPTION WHEN duplicate_object THEN
    -- policy already exists
  WHEN undefined_table THEN
    RAISE NOTICE 'Table public.home_room_cards does not exist.';
  WHEN others THEN
    -- ignore
  END;
END$$;

-- Optional: grant select to anon (if you want public read)
-- GRANT SELECT ON public.home_room_cards TO anon;

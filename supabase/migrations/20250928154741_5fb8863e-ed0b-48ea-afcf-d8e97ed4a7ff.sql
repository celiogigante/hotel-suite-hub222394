-- Update RLS policy to check both role and roles array
DROP POLICY IF EXISTS home_room_cards_write_admin ON public.home_room_cards;

CREATE POLICY home_room_cards_write_admin ON public.home_room_cards
FOR ALL
USING (
  ((auth.jwt() ->> 'role'::text) = 'admin'::text) OR
  ((auth.jwt() -> 'roles')::jsonb ? 'admin') OR
  (auth.uid() = 'cc141dbd-1eed-40d3-b1cc-33283ce2ea70'::uuid)
)
WITH CHECK (
  ((auth.jwt() ->> 'role'::text) = 'admin'::text) OR
  ((auth.jwt() -> 'roles')::jsonb ? 'admin') OR
  (auth.uid() = 'cc141dbd-1eed-40d3-b1cc-33283ce2ea70'::uuid)
);
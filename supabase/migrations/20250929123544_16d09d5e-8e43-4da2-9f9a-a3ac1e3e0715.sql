-- Fix infinite recursion by updating is_hotel_admin function to use SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.is_hotel_admin(hotel uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = auth.uid()
      AND r.hotel_id = $1
      AND r.role IN ('admin','staff')
  );
$$;
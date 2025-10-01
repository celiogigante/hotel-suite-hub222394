-- Drop the foreign key constraint and the policy
DROP POLICY IF EXISTS "p_notif_select_owner" ON public.notifications;
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_reservation_id_fkey;

-- Alter reservation_id to TEXT to support test IDs
ALTER TABLE public.notifications 
ALTER COLUMN reservation_id TYPE TEXT USING reservation_id::TEXT;

-- Recreate index
DROP INDEX IF EXISTS idx_notifications_reservation;
CREATE INDEX idx_notifications_reservation ON public.notifications(reservation_id);

-- Recreate the policy
CREATE POLICY "p_notif_select_owner"
ON public.notifications
FOR SELECT
USING (
  to_email::text = COALESCE(
    (SELECT c.email FROM customers c WHERE c.user_id = auth.uid() AND c.hotel_id = notifications.hotel_id LIMIT 1),
    ''
  )::text
  OR EXISTS (
    SELECT 1 FROM reservations r 
    WHERE r.id::text = notifications.reservation_id 
    AND r.user_id = auth.uid()
  )
);
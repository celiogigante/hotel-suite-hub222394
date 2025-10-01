-- Create notifications table for tracking email/SMS notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  reservation_id UUID REFERENCES public.reservations(id) ON DELETE SET NULL,
  provider TEXT NOT NULL, -- 'resend', 'twilio', etc
  template TEXT NOT NULL, -- 'reservation_confirmation', 'reservation_admin_confirmation', etc
  to_email TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed')),
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Policy: Hotel admins can view their hotel's notifications
CREATE POLICY "Hotel admins can view notifications"
ON public.notifications
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_roles.user_id = auth.uid()
      AND user_roles.hotel_id = notifications.hotel_id
      AND user_roles.role IN ('admin', 'staff')
  )
);

-- Policy: Service role can insert notifications (for edge functions)
CREATE POLICY "Service role can insert notifications"
ON public.notifications
FOR INSERT
WITH CHECK (true);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_notifications_hotel_created ON public.notifications(hotel_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_reservation ON public.notifications(reservation_id);

-- Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
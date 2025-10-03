-- Reviews table stores customer feedback and featured testimonials
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reservation_id uuid REFERENCES public.reservations(id) ON DELETE SET NULL,
  rating numeric(2,1) NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  is_featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.reviews
  ADD CONSTRAINT reviews_hotel_user_unique UNIQUE (hotel_id, user_id);

CREATE INDEX IF NOT EXISTS idx_reviews_hotel_status ON public.reviews (hotel_id, status);
CREATE INDEX IF NOT EXISTS idx_reviews_featured ON public.reviews (hotel_id, is_featured);
CREATE INDEX IF NOT EXISTS idx_reviews_user ON public.reviews (user_id);

DROP TRIGGER IF EXISTS set_timestamp_reviews ON public.reviews;
CREATE TRIGGER set_timestamp_reviews
BEFORE UPDATE ON public.reviews
FOR EACH ROW
EXECUTE PROCEDURE trigger_set_timestamp();

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can read approved reviews"
ON public.reviews
FOR SELECT
TO anon
USING (status = 'approved');

CREATE POLICY "Authenticated users can read own reviews"
ON public.reviews
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Authenticated users can insert reviews"
ON public.reviews
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authenticated users can update pending reviews"
ON public.reviews
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id AND status = 'pending')
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Hotel admins can manage reviews"
ON public.reviews
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.user_roles r
    WHERE r.user_id = auth.uid()
      AND r.hotel_id = reviews.hotel_id
      AND r.role IN ('admin','staff')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.user_roles r
    WHERE r.user_id = auth.uid()
      AND r.hotel_id = reviews.hotel_id
      AND r.role IN ('admin','staff')
  )
);

ALTER PUBLICATION supabase_realtime ADD TABLE public.reviews;

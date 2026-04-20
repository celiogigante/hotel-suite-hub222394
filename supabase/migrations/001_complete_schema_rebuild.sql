-- ============================================================================
-- COMPLETE HOTEL MANAGEMENT SYSTEM SCHEMA
-- Run this FIRST in Supabase SQL Editor
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- ENUM TYPES
-- ============================================================================

CREATE TYPE IF NOT EXISTS public.reservation_status AS ENUM (
  'pending', 'confirmed', 'cancelled', 'paid', 'refunded'
);

CREATE TYPE IF NOT EXISTS public.payment_status AS ENUM (
  'pending', 'approved', 'rejected', 'refunded', 'cancelled'
);

CREATE TYPE IF NOT EXISTS public.review_status AS ENUM (
  'pending', 'approved', 'rejected'
);

CREATE TYPE IF NOT EXISTS public.user_role AS ENUM (
  'admin', 'staff', 'customer'
);

CREATE TYPE IF NOT EXISTS public.notification_status AS ENUM (
  'queued', 'sent', 'failed'
);

CREATE TYPE IF NOT EXISTS public.integration_provider AS ENUM (
  'stripe', 'resend', 'imagekit', 'booking_com', 'airbnb', 'custom'
);

-- ============================================================================
-- HOTELS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.hotels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  domain text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hotels_slug_check CHECK ((slug = lower(slug)))
);

CREATE INDEX IF NOT EXISTS idx_hotels_slug ON public.hotels(slug);
CREATE INDEX IF NOT EXISTS idx_hotels_domain ON public.hotels(domain);
CREATE INDEX IF NOT EXISTS idx_hotels_is_active ON public.hotels(is_active);

-- ============================================================================
-- ROOM TYPES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.room_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  base_price numeric(12,2) NOT NULL,
  max_guests integer NOT NULL,
  amenities jsonb DEFAULT '[]'::jsonb,
  images jsonb DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT room_types_base_price_check CHECK ((base_price >= (0)::numeric)),
  CONSTRAINT room_types_max_guests_check CHECK ((max_guests > 0))
);

CREATE INDEX IF NOT EXISTS idx_room_types_hotel_id ON public.room_types(hotel_id);

-- ============================================================================
-- ROOMS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  room_type_id uuid NOT NULL REFERENCES public.room_types(id) ON DELETE RESTRICT,
  number text NOT NULL,
  room_number text,
  floor text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_rooms_hotel_room_number UNIQUE (hotel_id, room_number)
);

CREATE INDEX IF NOT EXISTS idx_rooms_hotel_id ON public.rooms(hotel_id);
CREATE INDEX IF NOT EXISTS idx_rooms_room_type_id ON public.rooms(room_type_id);

-- ============================================================================
-- CUSTOMERS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  email citext NOT NULL,
  full_name text,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customers_hotel_id ON public.customers(hotel_id);
CREATE INDEX IF NOT EXISTS idx_customers_user_id ON public.customers(user_id);
CREATE INDEX IF NOT EXISTS idx_customers_email ON public.customers(email);

-- ============================================================================
-- RESERVATIONS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  room_id uuid REFERENCES public.rooms(id) ON DELETE SET NULL,
  reservation_code text,
  status public.reservation_status NOT NULL DEFAULT 'pending'::public.reservation_status,
  check_in date NOT NULL,
  check_out date NOT NULL,
  guests integer NOT NULL,
  total_amount numeric(12,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'BRL',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  checked_in_at timestamptz,
  checked_out_at timestamptz,
  nights integer GENERATED ALWAYS AS ((check_out - check_in)) STORED,
  CONSTRAINT reservations_check CHECK ((check_out > check_in)),
  CONSTRAINT reservations_guests_check CHECK ((guests > 0)),
  CONSTRAINT reservations_total_amount_check CHECK ((total_amount >= (0)::numeric)),
  CONSTRAINT uq_reservations_reservation_code UNIQUE (reservation_code)
);

CREATE INDEX IF NOT EXISTS idx_reservations_hotel_id ON public.reservations(hotel_id);
CREATE INDEX IF NOT EXISTS idx_reservations_customer_id ON public.reservations(customer_id);
CREATE INDEX IF NOT EXISTS idx_reservations_room_id ON public.reservations(room_id);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON public.reservations(status);
CREATE INDEX IF NOT EXISTS idx_reservations_dates ON public.reservations(check_in, check_out);

-- ============================================================================
-- PRODUCTS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid REFERENCES public.hotels(id) ON DELETE CASCADE,
  name text NOT NULL,
  sku text,
  price numeric(10,2) NOT NULL DEFAULT 0.00,
  currency text NOT NULL DEFAULT 'BRL',
  category text DEFAULT 'general'::text,
  description text,
  active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  product_type text DEFAULT 'product'::text,
  image_url text,
  CONSTRAINT products_product_type_check CHECK ((product_type = ANY (ARRAY['product'::text, 'service'::text])))
);

CREATE INDEX IF NOT EXISTS idx_products_hotel_id ON public.products(hotel_id);

-- ============================================================================
-- ROOM CHARGES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.room_charges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id uuid REFERENCES public.reservations(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  description text,
  unit_price numeric(10,2) DEFAULT 0.00,
  quantity integer DEFAULT 1,
  total numeric(10,2) GENERATED ALWAYS AS ((unit_price * (quantity)::numeric)) STORED,
  currency text NOT NULL DEFAULT 'BRL',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_room_charges_reservation_id ON public.room_charges(reservation_id);

-- ============================================================================
-- PAYMENTS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  reservation_id uuid NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  provider text NOT NULL,
  provider_payment_id text,
  status public.payment_status NOT NULL DEFAULT 'pending'::public.payment_status,
  amount numeric(12,2) NOT NULL,
  currency text NOT NULL DEFAULT 'BRL',
  raw jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payments_amount_check CHECK ((amount >= (0)::numeric))
);

CREATE INDEX IF NOT EXISTS idx_payments_hotel_id ON public.payments(hotel_id);
CREATE INDEX IF NOT EXISTS idx_payments_reservation_id ON public.payments(reservation_id);

-- ============================================================================
-- RECEIPTS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id uuid REFERENCES public.reservations(id) ON DELETE CASCADE,
  receipt_html text,
  issued_at timestamptz NOT NULL DEFAULT now(),
  total numeric(10,2) DEFAULT 0.00,
  currency text NOT NULL DEFAULT 'BRL'
);

CREATE INDEX IF NOT EXISTS idx_receipts_reservation_id ON public.receipts(reservation_id);

-- ============================================================================
-- PRICING RULES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.pricing_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  room_type_id uuid REFERENCES public.room_types(id) ON DELETE CASCADE,
  date_start date NOT NULL,
  date_end date NOT NULL,
  days_of_week integer[] DEFAULT '{1,2,3,4,5,6,7}'::integer[] NOT NULL,
  price numeric(12,2) NOT NULL,
  min_nights integer NOT NULL DEFAULT 1,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pricing_rules_check CHECK ((date_end >= date_start)),
  CONSTRAINT pricing_rules_min_nights_check CHECK ((min_nights > 0)),
  CONSTRAINT pricing_rules_price_check CHECK ((price >= (0)::numeric))
);

CREATE INDEX IF NOT EXISTS idx_pricing_rules_hotel_id ON public.pricing_rules(hotel_id);
CREATE INDEX IF NOT EXISTS idx_pricing_rules_room_type_id ON public.pricing_rules(room_type_id);

-- ============================================================================
-- REVIEWS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  reservation_id uuid REFERENCES public.reservations(id) ON DELETE SET NULL,
  rating smallint NOT NULL,
  comment text,
  status public.review_status NOT NULL DEFAULT 'pending'::public.review_status,
  is_featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);

CREATE INDEX IF NOT EXISTS idx_reviews_hotel_id ON public.reviews(hotel_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON public.reviews(user_id);

-- ============================================================================
-- NOTIFICATIONS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  reservation_id text,
  to_email citext,
  template text NOT NULL,
  payload jsonb DEFAULT '{}'::jsonb,
  provider text NOT NULL DEFAULT 'resend'::text,
  status public.notification_status NOT NULL DEFAULT 'queued'::public.notification_status,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_hotel_id ON public.notifications(hotel_id);

-- ============================================================================
-- HOTEL SETTINGS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.hotel_settings (
  hotel_id uuid PRIMARY KEY REFERENCES public.hotels(id) ON DELETE CASCADE,
  logo_url text,
  favicon_url text,
  primary_color text,
  secondary_color text,
  contact_email text,
  contact_phone text,
  address text,
  city text,
  state text,
  country text,
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- INTEGRATION SETTINGS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.integration_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  provider public.integration_provider NOT NULL,
  is_enabled boolean NOT NULL DEFAULT false,
  config jsonb DEFAULT '{}'::jsonb,
  secret_ref text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_integration_settings_hotel_id ON public.integration_settings(hotel_id);

-- ============================================================================
-- PRODUCT CATEGORIES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.product_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_categories_hotel_id ON public.product_categories(hotel_id);

-- ============================================================================
-- COLOR PALETTES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.color_palettes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  name text NOT NULL,
  tokens jsonb NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  palette jsonb
);

CREATE INDEX IF NOT EXISTS idx_color_palettes_hotel_id ON public.color_palettes(hotel_id);

-- ============================================================================
-- TEXT STRINGS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.text_strings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL,
  key text NOT NULL,
  type text NOT NULL,
  component_path text,
  locale text DEFAULT 'pt'::text,
  content text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_text_strings_hotel_id ON public.text_strings(hotel_id);

-- ============================================================================
-- RESERVATION ITEMS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.reservation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id uuid NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  room_type_id uuid NOT NULL REFERENCES public.room_types(id) ON DELETE RESTRICT,
  room_id uuid REFERENCES public.rooms(id) ON DELETE SET NULL,
  day date NOT NULL,
  nightly_rate numeric(12,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reservation_items_nightly_rate_check CHECK ((nightly_rate >= (0)::numeric))
);

CREATE INDEX IF NOT EXISTS idx_reservation_items_reservation_id ON public.reservation_items(reservation_id);

-- ============================================================================
-- RESERVATION EVENTS TABLE (Audit Trail)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.reservation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id uuid NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  type text NOT NULL,
  old_status public.reservation_status,
  new_status public.reservation_status,
  by_user uuid,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reservation_events_type_check CHECK ((type = ANY (ARRAY['checkin'::text, 'checkout'::text, 'status_change'::text])))
);

CREATE INDEX IF NOT EXISTS idx_reservation_events_reservation_id ON public.reservation_events(reservation_id);

-- ============================================================================
-- HOME ROOM CARDS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.home_room_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL,
  price numeric(10,2) NOT NULL DEFAULT 0,
  image_url text NOT NULL,
  description text DEFAULT ''::text,
  size text,
  guests integer,
  amenities text[] DEFAULT '{}'::text[],
  features text[] DEFAULT '{}'::text[],
  published boolean NOT NULL DEFAULT true,
  sort_order integer
);

-- ============================================================================
-- TIMESTAMP UPDATE TRIGGER FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply triggers
DROP TRIGGER IF EXISTS set_updated_at_room_types ON public.room_types;
CREATE TRIGGER set_updated_at_room_types
BEFORE UPDATE ON public.room_types
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_rooms ON public.rooms;
CREATE TRIGGER set_updated_at_rooms
BEFORE UPDATE ON public.rooms
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_reservations ON public.reservations;
CREATE TRIGGER set_updated_at_reservations
BEFORE UPDATE ON public.reservations
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_products ON public.products;
CREATE TRIGGER set_updated_at_products
BEFORE UPDATE ON public.products
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_hotel_settings ON public.hotel_settings;
CREATE TRIGGER set_updated_at_hotel_settings
BEFORE UPDATE ON public.hotel_settings
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_integration_settings ON public.integration_settings;
CREATE TRIGGER set_updated_at_integration_settings
BEFORE UPDATE ON public.integration_settings
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_product_categories ON public.product_categories;
CREATE TRIGGER set_updated_at_product_categories
BEFORE UPDATE ON public.product_categories
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_color_palettes ON public.color_palettes;
CREATE TRIGGER set_updated_at_color_palettes
BEFORE UPDATE ON public.color_palettes
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_pricing_rules ON public.pricing_rules;
CREATE TRIGGER set_updated_at_pricing_rules
BEFORE UPDATE ON public.pricing_rules
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_reviews ON public.reviews;
CREATE TRIGGER set_updated_at_reviews
BEFORE UPDATE ON public.reviews
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_home_room_cards ON public.home_room_cards;
CREATE TRIGGER set_updated_at_home_room_cards
BEFORE UPDATE ON public.home_room_cards
FOR EACH ROW
EXECUTE PROCEDURE public.set_updated_at();

-- ============================================================================
-- Row Level Security (RLS) POLICIES
-- ============================================================================

-- Hotels - Everyone can read active hotels
ALTER TABLE public.hotels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read active hotels"
ON public.hotels FOR SELECT
USING (is_active = true);

-- Room Types - Everyone can read
ALTER TABLE public.room_types ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read active room types"
ON public.room_types FOR SELECT
USING (is_active = true);

-- Home Room Cards - Everyone can read published
ALTER TABLE public.home_room_cards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read published home room cards"
ON public.home_room_cards FOR SELECT
USING (published = true);

-- ============================================================================
-- END OF SCHEMA
-- ============================================================================

-- 000_create_hotels_and_base_tables.sql
-- Base tables for the hotel system

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- MAIN HOTELS TABLE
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

CREATE TYPE IF NOT EXISTS public.integration_provider AS ENUM ('stripe', 'resend', 'imagekit', 'booking_com', 'airbnb', 'custom');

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
-- PRODUCTS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid REFERENCES public.hotels(id) ON DELETE CASCADE,
  name text NOT NULL,
  sku text,
  price numeric(10,2) NOT NULL DEFAULT 0.00,
  currency text DEFAULT 'BRL',
  category text DEFAULT 'general',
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
-- TIMESTAMP UPDATE TRIGGER FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to hotel_settings
DROP TRIGGER IF EXISTS set_updated_at_hotel_settings ON public.hotel_settings;
CREATE TRIGGER set_updated_at_hotel_settings
BEFORE UPDATE ON public.hotel_settings
FOR EACH ROW
EXECUTE PROCEDURE public.trigger_set_timestamp();

-- Apply to integration_settings
DROP TRIGGER IF EXISTS set_updated_at_integration_settings ON public.integration_settings;
CREATE TRIGGER set_updated_at_integration_settings
BEFORE UPDATE ON public.integration_settings
FOR EACH ROW
EXECUTE PROCEDURE public.trigger_set_timestamp();

-- Apply to product_categories
DROP TRIGGER IF EXISTS set_updated_at_product_categories ON public.product_categories;
CREATE TRIGGER set_updated_at_product_categories
BEFORE UPDATE ON public.product_categories
FOR EACH ROW
EXECUTE PROCEDURE public.trigger_set_timestamp();

-- Apply to products
DROP TRIGGER IF EXISTS set_updated_at_products ON public.products;
CREATE TRIGGER set_updated_at_products
BEFORE UPDATE ON public.products
FOR EACH ROW
EXECUTE PROCEDURE public.trigger_set_timestamp();

-- ============================================================================
-- ENABLE RLS (Row Level Security) for hotels table
-- ============================================================================

ALTER TABLE public.hotels ENABLE ROW LEVEL SECURITY;

-- Anyone can read active hotels
CREATE POLICY "Anyone can read active hotels"
ON public.hotels
FOR SELECT
USING (is_active = true);

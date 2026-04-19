-- Migration script to recreate all public tables in new Supabase instance
-- Generated from backup analysis

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "citext";

-- Drop existing tables (if migrating fresh)
DROP TABLE IF EXISTS public.webhook_events CASCADE;
DROP TABLE IF EXISTS public.user_roles CASCADE;
DROP TABLE IF EXISTS public.translations CASCADE;
DROP TABLE IF EXISTS public.text_strings CASCADE;
DROP TABLE IF EXISTS public.rooms CASCADE;
DROP TABLE IF EXISTS public.room_charges CASCADE;
DROP TABLE IF EXISTS public.receipts CASCADE;
DROP TABLE IF EXISTS public.reviews CASCADE;
DROP TABLE IF EXISTS public.reservation_items CASCADE;
DROP TABLE IF EXISTS public.reservation_events CASCADE;
DROP TABLE IF EXISTS public.reservations CASCADE;
DROP TABLE IF EXISTS public.pricing_rules CASCADE;
DROP TABLE IF EXISTS public.products CASCADE;
DROP TABLE IF EXISTS public.product_categories CASCADE;
DROP TABLE IF EXISTS public.payments CASCADE;
DROP TABLE IF EXISTS public.notifications CASCADE;
DROP TABLE IF EXISTS public.integration_settings CASCADE;
DROP TABLE IF EXISTS public.hotels CASCADE;
DROP TABLE IF EXISTS public.hotel_settings CASCADE;
DROP TABLE IF EXISTS public.home_room_cards CASCADE;
DROP TABLE IF EXISTS public.room_types CASCADE;
DROP TABLE IF EXISTS public.customers CASCADE;
DROP TABLE IF EXISTS public.color_palettes CASCADE;
DROP TABLE IF EXISTS public.cash_movements CASCADE;

-- Drop enum types
DROP TYPE IF EXISTS public.integration_provider CASCADE;
DROP TYPE IF EXISTS public.notification_status CASCADE;
DROP TYPE IF EXISTS public.payment_status CASCADE;
DROP TYPE IF EXISTS public.reservation_status CASCADE;
DROP TYPE IF EXISTS public.review_status CASCADE;
DROP TYPE IF EXISTS public.user_role CASCADE;

-- Create enum types
CREATE TYPE public.integration_provider AS ENUM ('supabase', 'mercadopago', 'resend', 'imagekit', 'builder_cms');
CREATE TYPE public.notification_status AS ENUM ('queued', 'sent', 'failed', 'delivered');
CREATE TYPE public.payment_status AS ENUM ('pending', 'completed', 'failed', 'refunded');
CREATE TYPE public.reservation_status AS ENUM ('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled');
CREATE TYPE public.review_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE public.user_role AS ENUM ('owner', 'manager', 'staff', 'guest');

-- Hotels table
CREATE TABLE public.hotels (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name text NOT NULL,
    slug text NOT NULL UNIQUE,
    domain text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT hotels_slug_check CHECK ((slug = lower(slug)))
);

-- Hotel Settings table
CREATE TABLE public.hotel_settings (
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
    is_public boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Color Palettes table
CREATE TABLE public.color_palettes (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    name text NOT NULL,
    tokens jsonb NOT NULL,
    palette jsonb,
    is_default boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Customers table
CREATE TABLE public.customers (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    user_id uuid,
    email public.citext NOT NULL,
    full_name text,
    phone text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    UNIQUE(hotel_id, email)
);

-- Room Types table
CREATE TABLE public.room_types (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    name text NOT NULL,
    description text,
    base_price numeric(12,2) NOT NULL,
    max_guests integer NOT NULL,
    amenities jsonb DEFAULT '[]'::jsonb NOT NULL,
    images jsonb DEFAULT '[]'::jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    published boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT room_types_base_price_check CHECK ((base_price >= 0)),
    CONSTRAINT room_types_max_guests_check CHECK ((max_guests > 0))
);

-- Rooms table
CREATE TABLE public.rooms (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    room_type_id uuid NOT NULL REFERENCES public.room_types(id) ON DELETE CASCADE,
    number text NOT NULL,
    floor text,
    room_number text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    UNIQUE(hotel_id, number)
);

-- Home Room Cards table (for homepage)
CREATE TABLE public.home_room_cards (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name text NOT NULL,
    price numeric(10,2) DEFAULT 0 NOT NULL,
    image_url text NOT NULL,
    description text DEFAULT '',
    size text,
    guests integer,
    amenities text[] DEFAULT '{}'::text[],
    features text[] DEFAULT '{}'::text[],
    published boolean DEFAULT true NOT NULL,
    sort_order integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Pricing Rules table
CREATE TABLE public.pricing_rules (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    room_type_id uuid REFERENCES public.room_types(id) ON DELETE CASCADE,
    date_start date NOT NULL,
    date_end date NOT NULL,
    days_of_week integer[] DEFAULT '{1,2,3,4,5,6,7}'::integer[] NOT NULL,
    price numeric(12,2) NOT NULL,
    min_nights integer DEFAULT 1 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT pricing_rules_check CHECK ((date_end >= date_start)),
    CONSTRAINT pricing_rules_min_nights_check CHECK ((min_nights > 0)),
    CONSTRAINT pricing_rules_price_check CHECK ((price >= 0))
);

-- Reservations table
CREATE TABLE public.reservations (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    user_id uuid,
    room_id uuid REFERENCES public.rooms(id) ON DELETE SET NULL,
    status public.reservation_status DEFAULT 'pending' NOT NULL,
    check_in date NOT NULL,
    check_out date NOT NULL,
    guests integer NOT NULL,
    total_amount numeric(12,2) DEFAULT 0 NOT NULL,
    currency text DEFAULT 'BRL' NOT NULL,
    reservation_code text,
    notes text,
    checked_in_at timestamp with time zone,
    checked_out_at timestamp with time zone,
    nights integer GENERATED ALWAYS AS ((check_out - check_in)) STORED,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT reservations_check CHECK ((check_out > check_in)),
    CONSTRAINT reservations_guests_check CHECK ((guests > 0)),
    CONSTRAINT reservations_total_amount_check CHECK ((total_amount >= 0))
);

-- Reservation Items table
CREATE TABLE public.reservation_items (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    reservation_id uuid NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
    room_type_id uuid NOT NULL REFERENCES public.room_types(id) ON DELETE CASCADE,
    room_id uuid REFERENCES public.rooms(id) ON DELETE SET NULL,
    day date NOT NULL,
    nightly_rate numeric(12,2) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT reservation_items_nightly_rate_check CHECK ((nightly_rate >= 0))
);

-- Reservation Events table
CREATE TABLE public.reservation_events (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    reservation_id uuid NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
    type text NOT NULL,
    old_status public.reservation_status,
    new_status public.reservation_status,
    by_user uuid,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT reservation_events_type_check CHECK ((type = ANY (ARRAY['checkin'::text, 'checkout'::text, 'status_change'::text])))
);

-- Payments table
CREATE TABLE public.payments (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    reservation_id uuid NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
    provider text NOT NULL,
    provider_payment_id text,
    status public.payment_status DEFAULT 'pending' NOT NULL,
    amount numeric(12,2) NOT NULL,
    currency text DEFAULT 'BRL' NOT NULL,
    raw jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT payments_amount_check CHECK ((amount >= 0))
);

-- Products table
CREATE TABLE public.products (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid REFERENCES public.hotels(id) ON DELETE CASCADE,
    name text NOT NULL,
    sku text,
    price numeric(10,2) DEFAULT 0.00 NOT NULL,
    currency text DEFAULT 'BRL',
    category text DEFAULT 'general',
    description text,
    image_url text,
    product_type text DEFAULT 'product',
    active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT products_product_type_check CHECK ((product_type = ANY (ARRAY['product'::text, 'service'::text])))
);

-- Product Categories table
CREATE TABLE public.product_categories (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    name text NOT NULL,
    description text,
    sort_order integer DEFAULT 0,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

-- Room Charges table
CREATE TABLE public.room_charges (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    reservation_id uuid REFERENCES public.reservations(id) ON DELETE CASCADE,
    product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
    description text,
    unit_price numeric(10,2) DEFAULT 0.00,
    quantity integer DEFAULT 1,
    total numeric(10,2) GENERATED ALWAYS AS ((unit_price * (quantity)::numeric)) STORED,
    currency text DEFAULT 'BRL',
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Receipts table
CREATE TABLE public.receipts (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    reservation_id uuid REFERENCES public.reservations(id) ON DELETE SET NULL,
    receipt_html text,
    total numeric(10,2) DEFAULT 0.00,
    currency text DEFAULT 'BRL',
    issued_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Reviews table
CREATE TABLE public.reviews (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    user_id uuid,
    reservation_id uuid REFERENCES public.reservations(id) ON DELETE SET NULL,
    rating smallint NOT NULL,
    comment text,
    status public.review_status DEFAULT 'pending' NOT NULL,
    is_featured boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);

-- Integration Settings table
CREATE TABLE public.integration_settings (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    provider public.integration_provider NOT NULL,
    is_enabled boolean DEFAULT false NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    secret_ref text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    UNIQUE(hotel_id, provider)
);

-- Notifications table
CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    reservation_id text,
    to_email public.citext,
    template text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    provider text DEFAULT 'resend' NOT NULL,
    status public.notification_status DEFAULT 'queued' NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Text Strings table
CREATE TABLE public.text_strings (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    key text NOT NULL,
    type text NOT NULL,
    component_path text,
    locale text DEFAULT 'pt',
    content text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

-- Translations table
CREATE TABLE public.translations (
    id bigserial PRIMARY KEY,
    namespace text DEFAULT 'default' NOT NULL,
    key text NOT NULL,
    locale text NOT NULL,
    value text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    UNIQUE(namespace, key, locale)
);

-- User Roles table
CREATE TABLE public.user_roles (
    user_id uuid NOT NULL,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    role public.user_role NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    PRIMARY KEY (user_id, hotel_id)
);

-- Cash Movements table
CREATE TABLE public.cash_movements (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid REFERENCES public.hotels(id) ON DELETE CASCADE,
    amount numeric(12,2) NOT NULL,
    kind text NOT NULL,
    description text,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

-- Webhook Events table
CREATE TABLE public.webhook_events (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
    provider text NOT NULL,
    event_type text,
    payload jsonb NOT NULL,
    signature text,
    processed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Create indexes for performance
CREATE INDEX idx_hotels_is_active ON public.hotels(is_active);
CREATE INDEX idx_hotels_slug ON public.hotels(slug);
CREATE INDEX idx_customers_hotel_id ON public.customers(hotel_id);
CREATE INDEX idx_customers_email ON public.customers(email);
CREATE INDEX idx_room_types_hotel_id ON public.room_types(hotel_id);
CREATE INDEX idx_rooms_hotel_id ON public.rooms(hotel_id);
CREATE INDEX idx_rooms_room_type_id ON public.rooms(room_type_id);
CREATE INDEX idx_reservations_hotel_id ON public.reservations(hotel_id);
CREATE INDEX idx_reservations_customer_id ON public.reservations(customer_id);
CREATE INDEX idx_reservations_status ON public.reservations(status);
CREATE INDEX idx_reservations_check_in ON public.reservations(check_in);
CREATE INDEX idx_reservations_check_out ON public.reservations(check_out);
CREATE INDEX idx_payments_hotel_id ON public.payments(hotel_id);
CREATE INDEX idx_payments_reservation_id ON public.payments(reservation_id);
CREATE INDEX idx_reviews_hotel_id ON public.reviews(hotel_id);
CREATE INDEX idx_notifications_hotel_id ON public.notifications(hotel_id);
CREATE INDEX idx_integration_settings_hotel_id ON public.integration_settings(hotel_id);
CREATE INDEX idx_products_hotel_id ON public.products(hotel_id);
CREATE INDEX idx_pricing_rules_hotel_id ON public.pricing_rules(hotel_id);
CREATE INDEX idx_reservation_items_reservation_id ON public.reservation_items(reservation_id);
CREATE INDEX idx_room_charges_reservation_id ON public.room_charges(reservation_id);

-- Enable RLS (Row Level Security) for multi-tenancy
ALTER TABLE public.hotels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Create basic RLS policies (adjust based on your auth setup)
CREATE POLICY hotels_public ON public.hotels FOR SELECT USING (is_active = true);
CREATE POLICY hotel_settings_public ON public.hotel_settings FOR SELECT USING (is_public = true);

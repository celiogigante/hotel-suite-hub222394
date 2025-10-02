-- 003_create_reservations.sql
-- Creates reservations table to store bookings and check-in/out status

CREATE TABLE IF NOT EXISTS reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid REFERENCES hotels(id) ON DELETE CASCADE,
  room_id uuid REFERENCES rooms(id) ON DELETE SET NULL,
  reservation_code text UNIQUE NOT NULL,
  customer_name text NOT NULL,
  customer_email text,
  customer_phone text,
  check_in date NOT NULL,
  check_out date NOT NULL,
  guests integer DEFAULT 1,
  nights integer GENERATED ALWAYS AS (EXTRACT(day from (check_out - check_in))::int) STORED,
  total numeric(10,2) DEFAULT 0.00,
  status text NOT NULL DEFAULT 'booked', -- booked, checked_in, checked_out, cancelled, no_show
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_reservations_hotel_id ON reservations(hotel_id);
CREATE INDEX IF NOT EXISTS idx_reservations_room_id ON reservations(room_id);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);
CREATE INDEX IF NOT EXISTS idx_reservations_dates ON reservations(check_in, check_out);

DROP TRIGGER IF EXISTS set_timestamp_reservations ON reservations;
CREATE TRIGGER set_timestamp_reservations
BEFORE UPDATE ON reservations
FOR EACH ROW
EXECUTE PROCEDURE trigger_set_timestamp();

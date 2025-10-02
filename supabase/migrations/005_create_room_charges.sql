-- 005_create_room_charges.sql
-- Charges applied to reservations (products consumed, services)

CREATE TABLE IF NOT EXISTS room_charges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id uuid REFERENCES reservations(id) ON DELETE CASCADE,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  description text,
  unit_price numeric(10,2) DEFAULT 0.00,
  quantity integer DEFAULT 1,
  total numeric(10,2) GENERATED ALWAYS AS (unit_price * quantity) STORED,
  currency text DEFAULT 'BRL',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_room_charges_reservation_id ON room_charges(reservation_id);

-- 001_create_room_types.sql
-- Creates room_types table to define hotel room categories

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS room_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid REFERENCES hotels(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text,
  description text,
  capacity integer DEFAULT 1,
  beds integer DEFAULT 1,
  bed_configuration jsonb DEFAULT '[]'::jsonb, -- example: [{"type":"single","count":2},{"type":"double","count":1}]
  price numeric(10,2) NOT NULL DEFAULT 0.00,
  active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_room_types_hotel_id ON room_types(hotel_id);
CREATE INDEX IF NOT EXISTS idx_room_types_name ON room_types(name);

-- trigger to update updated_at
CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_timestamp_room_types ON room_types;
CREATE TRIGGER set_timestamp_room_types
BEFORE UPDATE ON room_types
FOR EACH ROW
EXECUTE PROCEDURE trigger_set_timestamp();

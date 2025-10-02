-- 002_create_rooms.sql
-- Creates rooms table with individual room records linked to room_types

CREATE TABLE IF NOT EXISTS rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid REFERENCES hotels(id) ON DELETE CASCADE,
  room_type_id uuid REFERENCES room_types(id) ON DELETE SET NULL,
  room_number text NOT NULL,
  floor integer,
  status text NOT NULL DEFAULT 'available', -- available, occupied, reserved, maintenance
  features jsonb DEFAULT '[]'::jsonb, -- arbitrary features
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_rooms_hotel_room_number ON rooms(hotel_id, room_number);
CREATE INDEX IF NOT EXISTS idx_rooms_room_type_id ON rooms(room_type_id);

DROP TRIGGER IF EXISTS set_timestamp_rooms ON rooms;
CREATE TRIGGER set_timestamp_rooms
BEFORE UPDATE ON rooms
FOR EACH ROW
EXECUTE PROCEDURE trigger_set_timestamp();

-- 006_create_receipts.sql
-- Stores generated receipt records (HTML payload or link)

CREATE TABLE IF NOT EXISTS receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id uuid REFERENCES reservations(id) ON DELETE CASCADE,
  receipt_html text,
  issued_at timestamptz NOT NULL DEFAULT now(),
  total numeric(10,2) DEFAULT 0.00,
  currency text DEFAULT 'BRL'
);

CREATE INDEX IF NOT EXISTS idx_receipts_reservation_id ON receipts(reservation_id);

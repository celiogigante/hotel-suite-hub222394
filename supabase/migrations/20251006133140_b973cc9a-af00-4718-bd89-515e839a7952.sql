-- Enable RLS on room_charges
ALTER TABLE public.room_charges ENABLE ROW LEVEL SECURITY;

-- Policy para permitir admins visualizar charges de suas reservas
CREATE POLICY "p_charges_select" ON public.room_charges
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.reservations r
    WHERE r.id = room_charges.reservation_id
    AND (is_hotel_admin(r.hotel_id) OR r.user_id = auth.uid())
  )
);

-- Policy para permitir admins criar charges
CREATE POLICY "p_charges_insert_admin" ON public.room_charges
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.reservations r
    WHERE r.id = room_charges.reservation_id
    AND is_hotel_admin(r.hotel_id)
  )
);

-- Policy para permitir admins atualizar charges
CREATE POLICY "p_charges_update_admin" ON public.room_charges
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.reservations r
    WHERE r.id = room_charges.reservation_id
    AND is_hotel_admin(r.hotel_id)
  )
);

-- Policy para permitir admins deletar charges
CREATE POLICY "p_charges_delete_admin" ON public.room_charges
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.reservations r
    WHERE r.id = room_charges.reservation_id
    AND is_hotel_admin(r.hotel_id)
  )
);

-- Trigger para calcular total automaticamente
CREATE OR REPLACE FUNCTION public.calculate_charge_total()
RETURNS TRIGGER AS $$
BEGIN
  NEW.total = NEW.unit_price * NEW.quantity;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER room_charges_calculate_total
BEFORE INSERT OR UPDATE ON public.room_charges
FOR EACH ROW
EXECUTE FUNCTION public.calculate_charge_total();

-- Trigger para atualizar o total da reserva quando charges mudam
CREATE OR REPLACE FUNCTION public.update_reservation_total_on_charge_change()
RETURNS TRIGGER AS $$
DECLARE
  new_total numeric;
BEGIN
  -- Calcular novo total somando todas as charges
  SELECT COALESCE(SUM(total), 0) INTO new_total
  FROM public.room_charges
  WHERE reservation_id = COALESCE(NEW.reservation_id, OLD.reservation_id);
  
  -- Atualizar o total da reserva
  UPDATE public.reservations
  SET total_amount = new_total
  WHERE id = COALESCE(NEW.reservation_id, OLD.reservation_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER room_charges_update_reservation_total
AFTER INSERT OR UPDATE OR DELETE ON public.room_charges
FOR EACH ROW
EXECUTE FUNCTION public.update_reservation_total_on_charge_change();
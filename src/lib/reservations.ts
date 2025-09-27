import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

export type RoomType = Tables<'room_types'>;
export type PricingRule = Tables<'pricing_rules'>;

export type ComputedItem = { day: string; nightly_rate: number };

const toDate = (s: string) => new Date(s + 'T00:00:00');

export const enumerateNights = (checkIn: string, checkOut: string): string[] => {
  const days: string[] = [];
  const start = toDate(checkIn);
  const end = toDate(checkOut);
  for (let d = new Date(start); d < end; d.setDate(d.getDate() + 1)) {
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
};

const dow = (iso: string) => new Date(iso + 'T00:00:00').getDay();

const pickRateForDay = (day: string, base: number, rules: PricingRule[], roomTypeId: string): number => {
  const candidates = rules.filter(r => {
    if (!r.is_active) return false;
    // overlap by date
    if (r.date_start > day || r.date_end < day) return false;
    // days of week constraint if provided
    if (Array.isArray(r.days_of_week) && r.days_of_week.length > 0) {
      if (!r.days_of_week.includes(dow(day))) return false;
    }
    // either global (null) or matches the selected type
    return !r.room_type_id || r.room_type_id === roomTypeId;
  });
  if (candidates.length === 0) return base;
  // precedence: type-specific over global; within ties pick highest price
  const typeSpecific = candidates.filter(c => c.room_type_id === roomTypeId);
  const pool = typeSpecific.length > 0 ? typeSpecific : candidates;
  return pool.reduce((max, r) => Math.max(max, r.price), base);
};

export const computePricing = async (hotelId: string, roomTypeId: string, checkIn: string, checkOut: string) => {
  const { data: rt, error: rtErr } = await (supabase as any)
    .from('room_types')
    .select('*')
    .eq('id', roomTypeId)
    .maybeSingle();
  if (rtErr || !rt) throw new Error(rtErr?.message || 'Tipo de quarto não encontrado');

  const { data: rules, error: rErr } = await (supabase as any)
    .from('pricing_rules')
    .select('*')
    .eq('hotel_id', hotelId)
    .eq('is_active', true)
    .lte('date_start', checkOut)
    .gte('date_end', checkIn);
  if (rErr) throw new Error(rErr.message);

  const nights = enumerateNights(checkIn, checkOut);
  const items: ComputedItem[] = nights.map(day => ({
    day,
    nightly_rate: pickRateForDay(day, (rt as RoomType).base_price, (rules || []) as PricingRule[], roomTypeId),
  }));
  const total = items.reduce((sum, i) => sum + i.nightly_rate, 0);
  return { items, total, base_price: (rt as RoomType).base_price };
};

export const upsertCustomer = async (hotelId: string, email: string, full_name: string | null, phone: string | null, user_id: string | null) => {
  const { data: existing } = await (supabase as any)
    .from('customers')
    .select('*')
    .eq('hotel_id', hotelId)
    .eq('email', email)
    .maybeSingle();
  if (existing) return existing as Tables<'customers'>;
  const { data, error } = await (supabase as any)
    .from('customers')
    .insert({ hotel_id: hotelId, email, full_name, phone, user_id })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as Tables<'customers'>;
};

export const createReservation = async (params: {
  hotelId: string;
  roomTypeId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  notes: string | null;
  customer: { email: string; name: string | null; phone: string | null };
  userId?: string | null;
}) => {
  const nights = enumerateNights(params.checkIn, params.checkOut);
  if (nights.length <= 0) throw new Error('Período inválido');

  const { items, total } = await computePricing(params.hotelId, params.roomTypeId, params.checkIn, params.checkOut);

  const customer = await upsertCustomer(
    params.hotelId,
    params.customer.email,
    params.customer.name || null,
    params.customer.phone || null,
    params.userId ?? null
  );

  const { data: res, error: resErr } = await (supabase as any)
    .from('reservations')
    .insert({
      hotel_id: params.hotelId,
      customer_id: customer.id,
      check_in: params.checkIn,
      check_out: params.checkOut,
      guests: params.guests,
      notes: params.notes,
      status: 'pending',
      currency: 'BRL',
      total_amount: total,
      user_id: params.userId ?? null,
    })
    .select('id')
    .single();
  if (resErr) throw new Error(resErr.message);

  const payload = items.map(i => ({
    reservation_id: res.id,
    day: i.day,
    nightly_rate: i.nightly_rate,
    room_type_id: params.roomTypeId,
  }));
  const { error: itemsErr } = await (supabase as any)
    .from('reservation_items')
    .insert(payload);
  if (itemsErr) {
    // attempt to rollback reservation to avoid orphan
    await (supabase as any).from('reservations').delete().eq('id', res.id);
    throw new Error(itemsErr.message);
  }

  return { reservation_id: res.id, total, nights: items.length };
};

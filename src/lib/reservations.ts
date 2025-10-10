import { supabase, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '@/integrations/supabase/client';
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
    if (r.date_start > day || r.date_end < day) return false;
    if (Array.isArray(r.days_of_week) && r.days_of_week.length > 0) {
      if (!r.days_of_week.includes(dow(day))) return false;
    }
    return !r.room_type_id || r.room_type_id === roomTypeId;
  });
  if (candidates.length === 0) return base;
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
  return { items, total, base_price: (rt as RoomType).base_price, room_type_name: (rt as RoomType).name };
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
  customer: { email: string; name: string | null; phone: string | null; whatsapp?: string; cpf?: string };
  userId?: string | null;
}) => {
  const nights = enumerateNights(params.checkIn, params.checkOut);
  if (nights.length <= 0) throw new Error('Período inválido');

  const { items, total, room_type_name } = await computePricing(params.hotelId, params.roomTypeId, params.checkIn, params.checkOut);
  const reservationItems = items.map(i => ({
    day: i.day,
    nightly_rate: i.nightly_rate,
    room_type_id: params.roomTypeId,
  }));

  // Create reservation via Edge Function (handles customer upsert with service role; bypasses RLS)
  const fnBase = SUPABASE_URL.replace('.supabase.co', '.functions.supabase.co');
  const createUrl = `${fnBase}/functions/v1/reservations`;
  const createResp = await fetch(createUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`, apikey: SUPABASE_PUBLISHABLE_KEY },
    body: JSON.stringify({
      hotel_id: params.hotelId,
      customer_email: params.customer.email,
      customer_name: params.customer.name || params.customer.email,
      customer_phone: params.customer.phone || params.customer.whatsapp || null,
      check_in: params.checkIn,
      check_out: params.checkOut,
      guests: params.guests,
      total: total,
      notes: params.notes || null,
      room_type_id: params.roomTypeId,
      items: reservationItems,
    }),
  });
  const createData = await createResp.json().catch(() => ({}));
  if (!createResp.ok || !createData?.ok || !createData?.data?.id) {
    const msg = createData?.error || createData?.message || 'Falha ao criar reserva (edge)';
    throw new Error(String(msg));
  }
  const reservationId = String(createData.data.id);


  try {
    const [{ data: settings }, { data: hotel }] = await Promise.all([
      (supabase as any)
        .from('hotel_settings')
        .select('contact_email, contact_phone, logo_url, address, city, state, country')
        .eq('hotel_id', params.hotelId)
        .maybeSingle(),
      (supabase as any)
        .from('hotels')
        .select('name,domain')
        .eq('id', params.hotelId)
        .maybeSingle(),
    ]);

    const adminEmail = (settings as Tables<'hotel_settings'> | null)?.contact_email || null;
    const url = `${fnBase}/functions/v1/notify-reservation`;
    // compute send_subdomain to match Resend verification (try send.www.domain when appropriate)
    const hotelDomain = (hotel as Tables<'hotels'> | null)?.domain || null;
    const sendSubdomain = hotelDomain
      ? (hotelDomain.startsWith('www.') ? `send.${hotelDomain}` : `send.www.${hotelDomain}`)
      : null;
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`, apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({
        hotel_id: params.hotelId,
        reservation_id: reservationId,
        to_admin: adminEmail,
        to_customer: params.customer.email,
        customer_name: params.customer.name || params.customer.email,
        customer_phone: params.customer.phone || params.customer.whatsapp || null,
        check_in: params.checkIn,
        check_out: params.checkOut,
        nights: nights.length,
        guests: params.guests,
        total,
        room_type_name,
        hotel_name: (hotel as Tables<'hotels'> | null)?.name || null,
        hotel_logo_url: (settings as any)?.logo_url || null,
        hotel_contact_email: (settings as any)?.contact_email || null,
        hotel_contact_phone: (settings as any)?.contact_phone || null,
        hotel_address: [
          (settings as any)?.address,
          (settings as any)?.city,
          (settings as any)?.state,
          (settings as any)?.country,
        ].filter(Boolean).join(', ') || null,
        domain: hotelDomain,
        send_subdomain: sendSubdomain,
      }),
    }).catch(() => {});

    // Chamar process-notifications para enviar emails imediatamente
    const processUrl = `${fnBase}/functions/v1/process-notifications`;
    fetch(processUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`, apikey: SUPABASE_PUBLISHABLE_KEY },
      body: '{}',
    }).catch(() => {});
  } catch (_) {
    // do not block reservation if notification fails
  }

  return { reservation_id: reservationId, total, nights: items.length };
};

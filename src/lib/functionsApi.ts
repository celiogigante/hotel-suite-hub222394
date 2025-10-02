import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '@/integrations/supabase/client';

const fnBase = SUPABASE_URL.replace('.supabase.co', '.functions.supabase.co') + '/functions/v1';

async function fetchJson(path: string, opts: RequestInit = {}) {
  // build URL robustly
  const base = fnBase.endsWith('/') ? fnBase.slice(0, -1) : fnBase;
  const rel = path.startsWith('/') ? path : `/${path}`;
  const url = path.startsWith('http') ? path : `${base}${rel}`;

  const headers = new Headers(opts.headers || {});
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  // include the public/anon key so Supabase Functions that require an apikey/Authorization header accept calls from the frontend
  if (typeof SUPABASE_PUBLISHABLE_KEY === 'string' && SUPABASE_PUBLISHABLE_KEY) {
    if (!headers.has('apikey')) headers.set('apikey', SUPABASE_PUBLISHABLE_KEY);
    if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${SUPABASE_PUBLISHABLE_KEY}`);
  }

  let res: Response;
  try {
    res = await fetch(url, { ...opts, headers });
  } catch (err: any) {
    // network-level failure
    throw new Error(`Network error while fetching ${url}: ${err?.message || String(err)}`);
  }

  const text = await res.text().catch(() => '');
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) {
    const message = json?.error || json?.message || `HTTP ${res.status} ${res.statusText}`;
    throw new Error(String(message));
  }
  return json;
}

// Hotels
export const getHotels = async (params: { id?: string; slug?: string; domain?: string; is_active?: boolean } = {}) => {
  const search = new URLSearchParams();
  if (params.id) search.set('id', params.id);
  if (params.slug) search.set('slug', params.slug);
  if (params.domain) search.set('domain', params.domain);
  if (typeof params.is_active === 'boolean') search.set('is_active', params.is_active ? 'true' : 'false');
  const qs = search.toString() ? `?${search.toString()}` : '';
  return (await fetchJson(`/hotels${qs}`, { method: 'GET' })) as any;
};
export const createHotel = async (payload: any) => {
  return (await fetchJson('/hotels', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateHotel = async (payload: any) => {
  return (await fetchJson('/hotels', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteHotel = async (id: string) => {
  return (await fetchJson(`/hotels?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Hotel settings
export const getHotelSettings = async (hotel_id: string) => {
  return (await fetchJson(`/hotel-settings?hotel_id=${encodeURIComponent(hotel_id)}`, { method: 'GET' })) as any;
};
export const upsertHotelSettings = async (payload: any) => {
  return (await fetchJson('/hotel-settings', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteHotelSettings = async (hotel_id: string) => {
  return (await fetchJson(`/hotel-settings?hotel_id=${encodeURIComponent(hotel_id)}`, { method: 'DELETE' })) as any;
};

// Integration settings
export const getIntegrationSettings = async (params: { hotel_id: string; provider?: string }) => {
  const search = new URLSearchParams();
  search.set('hotel_id', params.hotel_id);
  if (params.provider) search.set('provider', params.provider);
  const qs = `?${search.toString()}`;
  return (await fetchJson(`/integration-settings${qs}`, { method: 'GET' })) as any;
};
export const upsertIntegrationSetting = async (payload: any) => {
  return (await fetchJson('/integration-settings', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteIntegrationSetting = async (params: { id?: string; hotel_id?: string; provider?: string }) => {
  if (params.id) {
    return (await fetchJson(`/integration-settings?id=${encodeURIComponent(params.id)}`, { method: 'DELETE' })) as any;
  }
  const search = new URLSearchParams();
  if (params.hotel_id) search.set('hotel_id', params.hotel_id);
  if (params.provider) search.set('provider', params.provider);
  const qs = search.toString();
  if (!qs) {
    throw new Error('deleteIntegrationSetting requires id or hotel_id/provider');
  }
  return (await fetchJson(`/integration-settings?${qs}`, { method: 'DELETE' })) as any;
};

// Room Types
export const getRoomTypes = async (hotel_id?: string) => {
  const qs = hotel_id ? `?hotel_id=${encodeURIComponent(hotel_id)}` : '';
  return (await fetchJson(`/room-types${qs}`, { method: 'GET' })) as any;
};
export const getRoomType = async (id: string) => {
  return (await fetchJson(`/room-types?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createRoomType = async (payload: any) => {
  return (await fetchJson('/room-types', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateRoomType = async (payload: any) => {
  return (await fetchJson('/room-types', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteRoomType = async (id: string) => {
  return (await fetchJson(`/room-types?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Rooms
export const getRooms = async (opts: { hotel_id?: string; room_type_id?: string } = {}) => {
  const params = new URLSearchParams();
  if (opts.hotel_id) params.set('hotel_id', opts.hotel_id);
  if (opts.room_type_id) params.set('room_type_id', opts.room_type_id);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return (await fetchJson(`/rooms${qs}`, { method: 'GET' })) as any;
};
export const getRoom = async (id: string) => {
  return (await fetchJson(`/rooms?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createRoom = async (payload: any) => {
  return (await fetchJson('/rooms', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateRoom = async (payload: any) => {
  return (await fetchJson('/rooms', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteRoom = async (id: string) => {
  return (await fetchJson(`/rooms?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Products
export const getProducts = async (opts: { hotel_id?: string; category?: string } = {}) => {
  const params = new URLSearchParams();
  if (opts.hotel_id) params.set('hotel_id', opts.hotel_id);
  if (opts.category) params.set('category', opts.category);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return (await fetchJson(`/products${qs}`, { method: 'GET' })) as any;
};
export const getProduct = async (id: string) => {
  return (await fetchJson(`/products?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createProduct = async (payload: any) => {
  return (await fetchJson('/products', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateProduct = async (payload: any) => {
  return (await fetchJson('/products', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteProduct = async (id: string) => {
  return (await fetchJson(`/products?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Reservations
export const getReservations = async (hotel_id?: string) => {
  const qs = hotel_id ? `?hotel_id=${encodeURIComponent(hotel_id)}` : '';
  return (await fetchJson(`/reservations${qs}`, { method: 'GET' })) as any;
};
export const getReservation = async (id: string) => {
  return (await fetchJson(`/reservations?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createReservationFn = async (payload: any) => {
  return (await fetchJson('/reservations', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateReservationFn = async (payload: any) => {
  return (await fetchJson('/reservations', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteReservationFn = async (id: string) => {
  return (await fetchJson(`/reservations?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Checkin / Checkout
export const doCheckin = async (reservation_id: string, room_id?: string, clerk?: string) => {
  return (await fetchJson('/checkin', { method: 'POST', body: JSON.stringify({ reservation_id, action: 'checkin', room_id, clerk }) })) as any;
};
export const doCheckout = async (reservation_id: string, room_id?: string, clerk?: string) => {
  return (await fetchJson('/checkin', { method: 'POST', body: JSON.stringify({ reservation_id, action: 'checkout', room_id, clerk }) })) as any;
};

// Charges
export const getCharges = async (reservation_id?: string) => {
  const qs = reservation_id ? `?reservation_id=${encodeURIComponent(reservation_id)}` : '';
  return (await fetchJson(`/charges${qs}`, { method: 'GET' })) as any;
};
export const addCharge = async (payload: any) => {
  return (await fetchJson('/charges', { method: 'POST', body: JSON.stringify(payload) })) as any;
};

// Home Room Cards
export const getHomeRoomCards = async (opts: { published?: boolean } = {}) => {
  const params = new URLSearchParams();
  if (typeof opts.published === 'boolean') params.set('published', String(opts.published));
  const qs = params.toString() ? `?${params.toString()}` : '';
  return (await fetchJson(`/home-room-cards${qs}`, { method: 'GET' })) as any;
};
export const getHomeRoomCard = async (id: string) => {
  return (await fetchJson(`/home-room-cards?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createHomeRoomCard = async (payload: any) => {
  return (await fetchJson('/home-room-cards', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateHomeRoomCard = async (payload: any) => {
  return (await fetchJson('/home-room-cards', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteHomeRoomCard = async (id: string) => {
  return (await fetchJson(`/home-room-cards?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Payments
export const getPayments = async (opts: { hotel_id?: string; reservation_id?: string; status?: string } = {}) => {
  const params = new URLSearchParams();
  if (opts.hotel_id) params.set('hotel_id', opts.hotel_id);
  if (opts.reservation_id) params.set('reservation_id', opts.reservation_id);
  if (opts.status) params.set('status', opts.status);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return (await fetchJson(`/payments${qs}`, { method: 'GET' })) as any;
};
export const getPayment = async (id: string) => {
  return (await fetchJson(`/payments?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createPayment = async (payload: any) => {
  return (await fetchJson('/payments', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updatePayment = async (payload: any) => {
  return (await fetchJson('/payments', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deletePayment = async (id: string) => {
  return (await fetchJson(`/payments?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

// Notifications
export const getNotifications = async (opts: { hotel_id?: string; reservation_id?: string; provider?: string; template?: string; status?: string } = {}) => {
  const params = new URLSearchParams();
  if (opts.hotel_id) params.set('hotel_id', opts.hotel_id);
  if (opts.reservation_id) params.set('reservation_id', opts.reservation_id);
  if (opts.provider) params.set('provider', opts.provider);
  if (opts.template) params.set('template', opts.template);
  if (opts.status) params.set('status', opts.status);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return (await fetchJson(`/notifications${qs}`, { method: 'GET' })) as any;
};
export const getNotification = async (id: string) => {
  return (await fetchJson(`/notifications?id=${encodeURIComponent(id)}`, { method: 'GET' })) as any;
};
export const createNotification = async (payload: any) => {
  return (await fetchJson('/notifications', { method: 'POST', body: JSON.stringify(payload) })) as any;
};
export const updateNotification = async (payload: any) => {
  return (await fetchJson('/notifications', { method: 'PUT', body: JSON.stringify(payload) })) as any;
};
export const deleteNotification = async (id: string) => {
  return (await fetchJson(`/notifications?id=${encodeURIComponent(id)}`, { method: 'DELETE' })) as any;
};

export default {
  // hotels
  getHotels, createHotel, updateHotel, deleteHotel,
  // hotel settings
  getHotelSettings, upsertHotelSettings, deleteHotelSettings,
  // integration settings
  getIntegrationSettings, upsertIntegrationSetting, deleteIntegrationSetting,
  // room-types
  getRoomTypes, getRoomType, createRoomType, updateRoomType, deleteRoomType,
  // rooms
  getRooms, getRoom, createRoom, updateRoom, deleteRoom,
  // products
  getProducts, getProduct, createProduct, updateProduct, deleteProduct,
  // reservations
  getReservations, getReservation, createReservationFn, updateReservationFn, deleteReservationFn,
  // checkin
  doCheckin, doCheckout,
  // charges
  getCharges, addCharge,
  // home room cards
  getHomeRoomCards, getHomeRoomCard, createHomeRoomCard, updateHomeRoomCard, deleteHomeRoomCard,
  // payments
  getPayments, getPayment, createPayment, updatePayment, deletePayment,
  // notifications
  getNotifications, getNotification, createNotification, updateNotification, deleteNotification,
};

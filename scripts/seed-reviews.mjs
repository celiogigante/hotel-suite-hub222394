import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://tlwgkminerwzypaaypvy.supabase.co';
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE;

if (!SERVICE_ROLE) {
  console.error('Missing SUPABASE_SERVICE_ROLE env var');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });

function randomFrom(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

async function seed() {
  try {
    // find or create a hotel
    const { data: hotels } = await supabase.from('hotels').select('id').limit(1);
    let hotelId = hotels && hotels.length ? hotels[0].id : null;
    if (!hotelId) {
      const insertHotel = await supabase.from('hotels').insert({ name: 'Seed Hotel', slug: 'seed-hotel' }).select().maybeSingle();
      if (insertHotel.error) throw insertHotel.error;
      hotelId = insertHotel.data.id;
      console.log('Created hotel id:', hotelId);
    }

    const comments = [
      'Excelente estadia, quarto muito confortável e equipe atenciosa.',
      'Localização perfeita e café da manhã saboroso. Recomendo!',
      'Cama um pouco dura, mas boa experiência no geral.',
      'Atendimento impecável e limpeza nota 10.',
      'Ótimo custo-benefício, voltaria com certeza.',
      'Piscina agradável e área externa bem cuidada.',
      'Quarto espaçoso e vista incrível.',
      'Check-in rápido, porém o aquecimento demorou a funcionar.',
      'Restaurante com pratos deliciosos, preço justo.',
      'Muito confortável para viagens a trabalho.'
    ];

    const rows = comments.map((c, i) => ({
      hotel_id: hotelId,
      user_id: null,
      reservation_id: null,
      rating: [5,4,4,5,5,4,5,3,5,4][i % 10],
      comment: c,
      status: i < 7 ? 'approved' : (i === 7 ? 'pending' : 'approved'),
      is_featured: i === 0 || i === 6,
      created_at: new Date(Date.now() - (i * 86400000)).toISOString(),
      updated_at: new Date(Date.now() - (i * 86400000)).toISOString(),
    }));

    const { data, error } = await supabase.from('reviews').insert(rows).select();
    if (error) {
      console.error('Insert error:', error);
      process.exit(1);
    }
    console.log('Inserted reviews:', data.length);
    data.forEach(d => console.log(d.id, d.rating, d.status));
    process.exit(0);
  } catch (err) {
    console.error('Unexpected error:', err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

seed();

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://tlwgkminerwzypaaypvy.supabase.co';
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE;

if (!SERVICE_ROLE) {
  console.error('Missing SUPABASE_SERVICE_ROLE env var');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, {
  auth: { persistSession: false }
});

async function seed() {
  const rows = [
    {
      name: 'Suíte Presidencial',
      price: 450.0,
      image_url: 'https://images.unsplash.com/photo-1560184897-6c4c8261f7b0?q=80&w=1200&auto=format&fit=crop',
      description: 'Máximo em luxo e conforto com vista panorâmica',
      size: '85m²',
      guests: 4,
      amenities: ['Wi-Fi Gratuito', 'Estacionamento', 'Room Service', 'Spa', 'Vista Oceano'],
      features: ['Até 4 pessoas', 'Banheira de hidro', 'Wi-Fi Premium', 'Minibar incluído'],
      published: true,
      sort_order: 1
    },
    {
      name: 'Quarto Executivo',
      price: 320.0,
      image_url: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?q=80&w=1200&auto=format&fit=crop',
      description: 'Elegante e funcional para viagens de negócios',
      size: '50m²',
      guests: 2,
      amenities: ['Wi-Fi Gratuito', 'Estacionamento', 'Room Service', 'Mesa de trabalho'],
      features: ['Até 2 pessoas', 'Mesa de trabalho', 'Cofre', 'TV Smart'],
      published: true,
      sort_order: 2
    },
    {
      name: 'Quarto Standard',
      price: 180.0,
      image_url: 'https://images.unsplash.com/photo-1505691723518-36a59b3b6a07?q=80&w=1200&auto=format&fit=crop',
      description: 'Conforto e elegância para uma estadia perfeita',
      size: '45m²',
      guests: 2,
      amenities: ['Wi-Fi Gratuito', 'Estacionamento', 'Room Service'],
      features: ['Até 2 pessoas', 'Banheiro privativo', 'Wi-Fi gratuito', 'Estacionamento'],
      published: true,
      sort_order: 3
    },
    {
      name: 'Suíte Família',
      price: 600.0,
      image_url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=1200&auto=format&fit=crop',
      description: 'Espaçosa, perfeita para famílias',
      size: '120m²',
      guests: 6,
      amenities: ['Wi-Fi Gratuito', 'Cozinha', 'Serviço de quarto', 'Área de estar'],
      features: ['2 quartos conectados', 'Kitchenette', 'Área de estar', 'Serviço de quarto'],
      published: true,
      sort_order: 4
    }
  ];

  try {
    const { data, error } = await supabase.from('home_room_cards').insert(rows);
    if (error) {
      console.error('Insert error:', error);
      process.exit(1);
    }
    console.log('Inserted rows:', data.length);
    process.exit(0);
  } catch (err) {
    console.error('Unexpected error:', err);
    process.exit(1);
  }
}

seed();

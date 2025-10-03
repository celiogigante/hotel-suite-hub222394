import { useEffect, useMemo, useState } from 'react';
import { Wifi, Car, Coffee, Users, Bath } from 'lucide-react';
import { getAmenityIcon, getAmenityLabel } from '@/lib/amenities';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Link } from 'react-router-dom';
import { useScrollTo } from '@/hooks/useScrollTo';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import roomLuxury from '@/assets/room-luxury.jpg';
import roomStandard from '@/assets/room-standard.jpg';

type RoomCard = {
  id: string | number;
  name: string;
  price: number;
  image_url: string;
  description: string;
  size: string | null;
  guests: number | null;
  amenities: string[];
  features: string[];
};

type HomeRoomCardRow = Database['public']['Tables']['home_room_cards']['Row'];

const optimizeImageUrl = (url: unknown): string => {
  if (typeof url !== 'string' || !url) return '';
  if (url.includes('imagekit.io') && !/([?&])tr=/.test(url)) {
    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}tr=f-webp,q-90`;
  }
  return url;
};

const normalizeStringArray = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(/[\n,;•\-|]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
};

const toNullableNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const sanitized = Number(value.replace(/[^0-9.,-]/g, '').replace(',', '.'));
    return Number.isFinite(sanitized) ? sanitized : null;
  }
  return null;
};

const mapHomeCardRow = (row: HomeRoomCardRow): RoomCard => {
  const imageCandidate = Array.isArray(row.image_url) ? row.image_url[0] : row.image_url;
  const price = toNullableNumber((row as any).price);
  const guests = toNullableNumber((row as any).guests);
  const optimizedImage = optimizeImageUrl(imageCandidate);
  return {
    id: row.id,
    name: row.name || 'Acomodação',
    price: price ?? 0,
    image_url: optimizedImage || '/placeholder.svg',
    description: row.description || '',
    size: typeof row.size === 'string' && row.size.trim() ? row.size : null,
    guests: guests ?? null,
    amenities: normalizeStringArray(row.amenities),
    features: normalizeStringArray(row.features),
  };
};

const fallbackRooms: RoomCard[] = [
  {
    id: 1,
    name: 'Suíte Presidencial',
    price: 450,
    image_url: roomLuxury,
    description: 'Máximo em luxo e conforto com vista panorâmica',
    size: '85m²',
    guests: 4,
    amenities: ['Wi-Fi Gratuito', 'Estacionamento', 'Room Service', 'Spa', 'Vista Oceano'],
    features: ['Até 4 pessoas', 'Banheira de hidro', 'Wi-Fi Premium', 'Minibar incluído'],
  },
  {
    id: 2,
    name: 'Quarto Standard',
    price: 180,
    image_url: roomStandard,
    description: 'Conforto e elegância para uma estadia perfeita',
    size: '45m²',
    guests: 2,
    amenities: ['Wi-Fi Gratuito', 'Estacionamento', 'Room Service'],
    features: ['Até 2 pessoas', 'Banheiro privativo', 'Wi-Fi gratuito', 'Estacionamento'],
  },
];

export const RoomsSection = () => {
  const { scrollToSection } = useScrollTo();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<RoomCard[] | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data, error } = await supabase
          .from('home_room_cards')
          .select('id,name,price,image_url,description,size,guests,amenities,features,published,sort_order,created_at')
          .order('sort_order', { ascending: true, nullsFirst: false })
          .order('published', { ascending: false })
          .order('created_at', { ascending: false });
        if (error) throw error;
        if (!mounted) return;
        const rowsData: HomeRoomCardRow[] = Array.isArray(data) ? (data as HomeRoomCardRow[]) : [];
        const prioritized = rowsData.filter((row) => row.published);
        const source = prioritized.length ? prioritized : rowsData;
        const mapped: RoomCard[] = source.map(mapHomeCardRow).filter((card) => card.name.trim());
        setRows(mapped.length ? mapped : null);
      } catch (error) {
        console.error('RoomsSection: failed to load home_room_cards', error);
        setRows(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const rooms = useMemo(() => rows || fallbackRooms, [rows]);

  const featureIcon = (label: string) => {
    const l = label.toLowerCase();
    if (l.includes('pessoa')) return Users;
    if (l.includes('banhe')) return Bath;
    if (l.includes('wi-fi') || l.includes('wifi')) return Wifi;
    if (l.includes('estacion')) return Car;
    if (l.includes('café') || l.includes('minibar') || l.includes('cafe')) return Coffee;
    return Wifi;
  };

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 bg-background/70 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16 animate-fade-in">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            Nossos <span className="text-primary">Quartos</span>
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Escolha entre nossas opções de acomodação, cada uma projetada para
            proporcionar máximo conforto e uma experiência inesquecível.
          </p>
        </div>

        <div className="relative">
          <Carousel
            opts={{ align: "start", loop: rooms.length > 2 }}
            className="w-full"
          >
            <CarouselContent>
              {rooms.map((room, index) => (
                <CarouselItem key={room.id} className="basis-full md:basis-1/2 lg:basis-1/2">
                  <Card
                    className="overflow-hidden shadow-elegant hover-scale animate-fade-in transition-elegant group border-border/50"
                    style={{ animationDelay: `${index * 0.15}s` }}
                  >
                    <div className="relative">
                      <img
                        src={room.image_url}
                        alt={room.name}
                        className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-overlay opacity-0 group-hover:opacity-30 transition-opacity duration-300" />
                      <div className="absolute bottom-4 left-4 right-4 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <p className="text-sm">{room.description}</p>
                      </div>
                      {room.size && (
                        <div className="absolute top-4 right-4">
                          <Badge className="bg-primary text-primary-foreground hover-scale">
                            {room.size}
                          </Badge>
                        </div>
                      )}
                    </div>

                    <CardContent className="p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="text-2xl font-bold mb-2">{room.name}</h3>
                          <p className="text-muted-foreground">{room.description}</p>
                        </div>
                        <div className="text-right">
                          <div className="text-3xl font-bold text-primary">
                            R$ {room.price}
                          </div>
                          <div className="text-sm text-muted-foreground">por noite</div>
                        </div>
                      </div>

                      {room.features.length > 0 && (
                        <div className="grid grid-cols-2 gap-4 mb-6">
                          {room.features.map((label, i) => {
                            const Icon = featureIcon(label);
                            return (
                              <div key={i} className="flex items-center space-x-2">
                                <Icon className="w-4 h-4 text-primary" />
                                <span className="text-sm">{label}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {room.amenities.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-6">
                          {room.amenities.map((amenity, i) => {
                            const Icon = getAmenityIcon(amenity);
                            const label = getAmenityLabel(amenity);
                            return (
                              <Badge key={i} variant="secondary" className="text-xs flex items-center gap-1">
                                <Icon className="w-3 h-3" />
                                <span>{label}</span>
                              </Badge>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex gap-3">
                        <Button
                          onClick={() => scrollToSection('reservation')}
                          className="flex-1 bg-primary hover:bg-primary-hover text-primary-foreground hover-scale"
                        >
                          Reservar Agora
                        </Button>
                        <Link to="/quartos" className="flex-1">
                          <Button variant="outline" className="w-full hover-scale">
                            Ver Detalhes
                          </Button>
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious className="-left-4 md:-left-8" />
            <CarouselNext className="-right-4 md:-right-8" />
          </Carousel>
        </div>

        <div className="text-center mt-12 animate-fade-in" style={{ animationDelay: '0.6s' }}>
          <Link to="/quartos">
            <Button
              size="lg"
              variant="outline"
              className="shadow-elegant hover-scale transition-elegant"
            >
              Ver Todos os Quartos
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
};

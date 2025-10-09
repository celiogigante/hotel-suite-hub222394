import { Wifi, Car, Coffee, Users, Bath, Calendar } from 'lucide-react';
import { getAmenityIcon, normalizeAmenityKeys } from '@/lib/amenities';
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
import { useI18n } from '@/i18n';
import { useMemo, useState, useEffect } from 'react';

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

const slugify = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

type HomeRoomCardRow = Database['public']['Tables']['home_room_cards']['Row'];

const optimizeImageUrl = (url: unknown): string => {
  if (typeof url !== 'string' || !url) return '';
  if (url.includes('imagekit.io') && !/([?&])tr=/.test(url)) {
    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}tr=f-webp,q-90`;
  }
  return url as string;
};

const normalizeStringArray = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(/[,;•\-\|\n]+/)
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

const fallbackRooms: RoomCard[] = [];

export const RoomsSection = () => {
  const { scrollToSection } = useScrollTo();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<RoomCard[] | null>(null);
  const { t } = useI18n();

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

  const translateField = (room: RoomCard, field: 'name' | 'description'): string => {
    const candidates = [
      `home_room_cards.${room.id}.${field}`,
      `home_room_cards.${room.name}.${field}`,
      `home_room_cards.${slugify(room.name)}.${field}`,
    ];
    for (const k of candidates) {
      const v = t(k);
      if (v !== k) return v;
    }
    return (room as any)[field] || '';
  };

  if (!rooms.length) return null;

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 bg-primary/10 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16 animate-fade-in">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            {t('sections.rooms.titlePrefix')} <span className="text-primary">{t('sections.rooms.titleHighlight')}</span>
          </h2>
          <p className="text-xl text-white/90 max-w-2xl mx-auto">
            {t('sections.rooms.subtitle')}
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
                    className="overflow-hidden shadow-elegant hover-scale animate-fade-in transition-elegant group border-border/50 flex flex-col"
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
                        <p className="text-sm">{(() => { const v = t(`home_room_cards.${room.id}.description`); return v === `home_room_cards.${room.id}.description` ? room.description : v; })()}</p>
                      </div>
                      {room.size && (
                        <div className="absolute top-4 right-4">
                          <Badge className="bg-primary text-primary-foreground hover-scale">
                            {room.size}
                          </Badge>
                        </div>
                      )}
                    </div>

                    <CardContent className="p-6 flex flex-col h-full">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="text-2xl font-bold mb-2">{(() => { const v = t(`home_room_cards.${room.id}.name`); return v === `home_room_cards.${room.id}.name` ? room.name : v; })()}</h3>
                          <p className="text-muted-foreground">{(() => { const v = t(`home_room_cards.${room.id}.description`); return v === `home_room_cards.${room.id}.description` ? room.description : v; })()}</p>
                        </div>
                        <div className="text-right">
                          <div className="text-3xl font-bold text-primary">
                            R$ {room.price}
                          </div>
                          <div className="text-sm text-muted-foreground">{t('sections.rooms.perNight')}</div>
                        </div>
                      </div>


                      {room.amenities.length > 0 && (
                        <div className="grid grid-cols-2 gap-4 mb-6 min-h-[96px] max-h-[96px] overflow-hidden">
                          {normalizeAmenityKeys(room.amenities).map((amenity, i) => {
                            const Icon = getAmenityIcon(amenity);
                            const key = `amenities.${amenity}`;
                            const label = t(key);
                            const text = label === key ? amenity : label;
                            return (
                              <div key={i} className="flex items-center space-x-2">
                                <Icon className="w-4 h-4 text-primary" />
                                <span className="text-sm">{text}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex gap-3 mt-auto">
                        <Button
                          onClick={() => scrollToSection('reservation')}
                          className="flex-1 bg-primary hover:bg-primary-hover text-primary-foreground hover-scale"
                        >
                          {t('sections.rooms.reserveNow')}
                        </Button>
                        <Link to="/quartos" className="flex-1">
                          <Button variant="outline" className="w-full hover-scale">
                            {t('sections.rooms.viewDetails')}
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
              {t('sections.rooms.viewAll')}
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
};

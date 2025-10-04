import { useState, useEffect, useMemo } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calendar, Filter } from 'lucide-react';
import { getAmenityIcon, getAmenityLabel, normalizeAmenityKeys } from '@/lib/amenities';
import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';

const Rooms = () => {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const { hotelId } = useHotel();
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (!hotelId) {
          setRooms([]);
          return;
        }
        const res = await functionsApi.getRoomTypes(hotelId);
        const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        if (!mounted) return;
        const mapped = (rows || [])
          .filter((r: any) => r.is_active !== false && r.published !== false)
          .sort((a: any, b: any) => Number(a.base_price || 0) - Number(b.base_price || 0))
          .map((r: any) => {
            const amenities: string[] = Array.isArray(r.amenities) ? normalizeAmenityKeys(r.amenities) : [];
            const category = (() => {
              if ((r.max_guests || 0) >= 4) return 'family';
              if (amenities.includes('hydro_bath') || amenities.includes('spa')) return 'luxury';
              if (amenities.includes('smart_tv') || amenities.includes('ac')) return 'executive';
              return 'standard';
            })();
            return {
              id: r.id,
              name: r.name,
              category,
              price: Number(r.base_price || 0),
              image: (Array.isArray(r.images) && r.images[0]) || '/public/placeholder.svg',
              capacity: r.max_guests ?? 2,
              description: r.description || '',
              amenities,
            };
          });
        setRooms(mapped);
      } catch (e) {
        setRooms([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [hotelId]);

  const categories = [
    { id: 'all', label: 'Todos os Quartos' },
    { id: 'luxury', label: 'Luxo' },
    { id: 'executive', label: 'Executivo' },
    { id: 'family', label: 'Família' },
    { id: 'standard', label: 'Standard' },
  ];

  const filteredRooms = selectedCategory === 'all'
    ? rooms
    : rooms.filter(room => room.category === selectedCategory);


  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="pt-16">
        <section className="py-20 bg-gradient-hero text-white">
          <div className="container mx-auto px-4 text-center">
            <h1 className="text-4xl md:text-6xl font-bold mb-6 animate-fade-in">Nossos Quartos</h1>
            <p className="text-xl max-w-3xl mx-auto animate-fade-in" style={{animationDelay: '0.2s'}}>
              Descubra opções de acomodação que atendem a todos os gostos e necessidades, do conforto essencial ao luxo mais refinado.
            </p>
          </div>
        </section>

        <section className="py-8 bg-background border-b border-border">
          <div className="container mx-auto px-4">
            <div className="flex items-center gap-4 justify-between flex-wrap">
              <div className="flex items-center gap-2">
                <Filter className="w-5 h-5 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Filtrar por categoria:</span>
              </div>

              <Tabs value={selectedCategory} onValueChange={setSelectedCategory}>
                <TabsList className="grid grid-cols-5 lg:w-auto">
                  {categories.map((category) => (
                    <TabsTrigger key={category.id} value={category.id} className="text-xs lg:text-sm">
                      {category.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
          </div>
        </section>

        <section className="py-20 bg-muted/30">
          <div className="container mx-auto px-4">
            <div className="grid lg:grid-cols-2 gap-8">
              {filteredRooms.map((room, index) => (
                <Card key={room.id} className="overflow-hidden hover-scale animate-fade-in shadow-elegant border-border/50 flex flex-col" style={{animationDelay: `${index * 0.2}s`}}>
                  <div className="relative">
                    <img src={room.image} alt={room.name} className="w-full h-64 object-cover" />
                    <div className="absolute top-4 right-4">
                      <Badge className="bg-primary text-primary-foreground">{room.capacity === 1 ? '1 pessoa' : `${room.capacity} pessoas`}</Badge>
                    </div>
                  </div>
                  <CardContent className="p-6 space-y-4 flex flex-col h-full">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-xl font-bold text-foreground">{room.name}</h3>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-primary">R$ {room.price.toFixed(2)}</div>
                        <div className="text-xs text-muted-foreground">por noite</div>
                      </div>
                    </div>

                    <p className="text-muted-foreground text-sm min-h-[40px] max-h-[40px] overflow-hidden">{room.description}</p>

                    <div>
                      <h4 className="font-medium text-foreground mb-2">Comodidades:</h4>
                      <div className="grid grid-cols-2 gap-2 min-h-[96px] max-h-[96px] overflow-hidden">
                        {room.amenities.map((amenity: string, i: number) => {
                          const Icon = getAmenityIcon(amenity);
                          const label = getAmenityLabel(amenity);
                          return (
                            <div key={i} className="flex items-center gap-2 text-sm">
                              <Icon className="w-4 h-4 text-primary" />
                              <span>{label}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex gap-3 pt-4 mt-auto">
                      <Button variant="outline" className="flex-1" size="sm">Ver Detalhes</Button>
                      <Button className="flex-1 bg-primary hover:bg-primary-hover text-primary-foreground" size="sm"><Calendar className="w-4 h-4 mr-2" />Reservar</Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {filteredRooms.length === 0 && (
              <div className="text-center py-20"><div className="text-muted-foreground">Nenhum quarto encontrado nesta categoria.</div></div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default Rooms;

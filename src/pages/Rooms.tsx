import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Wifi, 
  Tv, 
  Car, 
  Coffee, 
  Utensils, 
  Bath, 
  Bed,
  Users,
  Star,
  Calendar,
  Filter
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Wifi,
  Tv,
  Car,
  Coffee,
  Utensils,
  Bath,
  Bed,
  Users,
  Star,
  Calendar,
  Filter
} from 'lucide-react';
import { useHotel } from '@/hooks/useHotel';
import { supabase } from '@/integrations/supabase/client';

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
          // fallback to empty
          setRooms([]);
          return;
        }
        const { data, error } = await supabase
          .from('room_types')
          .select('id,name,base_price,description,max_guests,images')
          .eq('hotel_id', hotelId)
          .eq('is_active', true)
          .order('base_price', { ascending: true });
        if (error) throw error;
        if (!mounted) return;
        const mapped = (data || []).map((r: any) => ({
          id: r.id,
          name: r.name,
          category: 'standard',
          price: r.base_price ?? 0,
          originalPrice: Math.round((r.base_price ?? 0) * 1.2),
          image: (Array.isArray(r.images) && r.images[0]) || '/src/assets/room-standard.jpg',
          rating: 4.5,
          reviews: 10,
          capacity: r.max_guests ?? 2,
          size: null,
          description: r.description || '',
          amenities: [],
          features: [],
        }));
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
    { id: 'standard', label: 'Standard' }
  ];

  const filteredRooms = selectedCategory === 'all'
    ? rooms
    : rooms.filter(room => room.category === selectedCategory);


  const getAmenityIcon = (amenity: string) => {
    const icons: Record<string, any> = {
      'Wifi': Wifi,
      'TV': Tv,
      'TV Smart': Tv,
      'Frigobar': Coffee,
      'Banheira': Bath,
      'Varanda': Car,
      'Room Service': Utensils,
      'Mesa de trabalho': Bed,
      'Cofre': Car,
      'Ar condicionado': Car,
      'Kitchenette': Utensils
    };
    return icons[amenity] || Car;
  };

  return (
    <div className="min-h-screen">
      <Navbar />
      
      <main className="pt-16">
        {/* Hero Section */}
        <section className="py-20 bg-gradient-hero text-white">
          <div className="container mx-auto px-4 text-center">
            <h1 className="text-4xl md:text-6xl font-bold mb-6 animate-fade-in">
              Nossos Quartos
            </h1>
            <p className="text-xl max-w-3xl mx-auto animate-fade-in" style={{animationDelay: '0.2s'}}>
              Descobra opções de acomodação que atendem a todos os gostos e necessidades, 
              do conforto essencial ao luxo mais refinado.
            </p>
          </div>
        </section>

        {/* Filter Section */}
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

        {/* Rooms Grid */}
        <section className="py-20 bg-muted/30">
          <div className="container mx-auto px-4">
            <div className="grid lg:grid-cols-2 gap-8">
              {filteredRooms.map((room, index) => (
                <Card 
                  key={room.id} 
                  className="overflow-hidden hover-scale animate-fade-in shadow-elegant border-border/50"
                  style={{animationDelay: `${index * 0.2}s`}}
                >
                  <div className="relative">
                    <img 
                      src={room.image} 
                      alt={room.name}
                      className="w-full h-64 object-cover"
                    />
                    <div className="absolute top-4 right-4">
                      <Badge className="bg-primary text-primary-foreground">
                        {room.capacity === 1 ? '1 pessoa' : `${room.capacity} pessoas`}
                      </Badge>
                    </div>
                    <div className="absolute top-4 left-4">
                      <Badge variant="secondary" className="bg-background/90">
                        {room.size}
                      </Badge>
                    </div>
                  </div>
                  
                  <CardContent className="p-6 space-y-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-xl font-bold text-foreground">{room.name}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="flex items-center gap-1">
                            <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                            <span className="text-sm font-medium">{room.rating}</span>
                          </div>
                          <span className="text-sm text-muted-foreground">
                            ({room.reviews} avaliações)
                          </span>
                        </div>
                      </div>
                      
                      <div className="text-right">
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-muted-foreground line-through">
                            R$ {room.originalPrice}
                          </span>
                          <Badge variant="destructive" className="text-xs">
                            -{Math.round((1 - room.price / room.originalPrice) * 100)}%
                          </Badge>
                        </div>
                        <div className="text-2xl font-bold text-primary">
                          R$ {room.price}
                        </div>
                        <div className="text-xs text-muted-foreground">por noite</div>
                      </div>
                    </div>
                    
                    <p className="text-muted-foreground text-sm">{room.description}</p>
                    
                    {/* Amenities */}
                    <div>
                      <h4 className="font-medium text-foreground mb-2">Comodidades:</h4>
                      <div className="flex flex-wrap gap-2">
                        {room.amenities.map((amenity, i) => {
                          const Icon = getAmenityIcon(amenity);
                          return (
                            <div 
                              key={i}
                              className="flex items-center gap-1 bg-muted/50 px-2 py-1 rounded-md text-xs"
                            >
                              <Icon className="w-3 h-3" />
                              <span>{amenity}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    
                    {/* Features */}
                    <div>
                      <h4 className="font-medium text-foreground mb-2">Características:</h4>
                      <div className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                        {room.features.map((feature, i) => (
                          <div key={i} className="flex items-center gap-1">
                            <div className="w-1 h-1 bg-primary rounded-full"></div>
                            {feature}
                          </div>
                        ))}
                      </div>
                    </div>
                    
                    <div className="flex gap-3 pt-4">
                      <Button variant="outline" className="flex-1" size="sm">
                        Ver Detalhes
                      </Button>
                      <Button className="flex-1 bg-primary hover:bg-primary-hover text-primary-foreground" size="sm">
                        <Calendar className="w-4 h-4 mr-2" />
                        Reservar
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            
            {filteredRooms.length === 0 && (
              <div className="text-center py-20">
                <div className="text-muted-foreground">
                  Nenhum quarto encontrado nesta categoria.
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Rooms;

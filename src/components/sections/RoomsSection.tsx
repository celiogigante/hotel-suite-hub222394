import { Wifi, Car, Coffee, Waves, Users, Bath } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Link } from 'react-router-dom';
import { useScrollTo } from '@/hooks/useScrollTo';
import roomLuxury from '@/assets/room-luxury.jpg';
import roomStandard from '@/assets/room-standard.jpg';

const rooms = [
  {
    id: 1,
    name: 'Suíte Presidencial',
    price: 450,
    image: roomLuxury,
    description: 'Máximo em luxo e conforto com vista panorâmica',
    size: '85m²',
    guests: 4,
    amenities: ['Wi-Fi Gratuito', 'Estacionamento', 'Room Service', 'Spa', 'Vista Oceano'],
    features: [
      { icon: Users, text: 'Até 4 pessoas' },
      { icon: Bath, text: 'Banheira de hidro' },
      { icon: Wifi, text: 'Wi-Fi Premium' },
      { icon: Coffee, text: 'Minibar incluído' }
    ]
  },
  {
    id: 2,
    name: 'Quarto Standard',
    price: 180,
    image: roomStandard,
    description: 'Conforto e elegância para uma estadia perfeita',
    size: '45m²',
    guests: 2,
    amenities: ['Wi-Fi Gratuito', 'Estacionamento', 'Room Service'],
    features: [
      { icon: Users, text: 'Até 2 pessoas' },
      { icon: Bath, text: 'Banheiro privativo' },
      { icon: Wifi, text: 'Wi-Fi gratuito' },
      { icon: Car, text: 'Estacionamento' }
    ]
  }
];

export const RoomsSection = () => {
  const { scrollToSection } = useScrollTo();

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 bg-background/70 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16 animate-fade-in">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            Nossos <span className="text-gradient">Quartos</span>
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Escolha entre nossas opções de acomodaç��o, cada uma projetada para
            proporcionar máximo conforto e uma experiência inesquecível.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {rooms.map((room, index) => (
            <Card 
              key={room.id} 
              className="overflow-hidden shadow-elegant hover-scale animate-fade-in transition-elegant group border-border/50"
              style={{animationDelay: `${index * 0.2}s`}}
            >
              <div className="relative">
                <img
                  src={room.image}
                  alt={room.name}
                  className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-overlay opacity-0 group-hover:opacity-30 transition-opacity duration-300" />
                <div className="absolute bottom-4 left-4 right-4 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <p className="text-sm">{room.description}</p>
                </div>
                <div className="absolute top-4 right-4">
                  <Badge className="bg-primary text-primary-foreground hover-scale">
                    {room.size}
                  </Badge>
                </div>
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

                <div className="grid grid-cols-2 gap-4 mb-6">
                  {room.features.map((feature, index) => (
                    <div key={index} className="flex items-center space-x-2">
                      <feature.icon className="w-4 h-4 text-primary" />
                      <span className="text-sm">{feature.text}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 mb-6">
                  {room.amenities.map((amenity, index) => (
                    <Badge key={index} variant="secondary" className="text-xs">
                      {amenity}
                    </Badge>
                  ))}
                </div>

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
          ))}
        </div>

        <div className="text-center mt-12 animate-fade-in" style={{animationDelay: '0.6s'}}>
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

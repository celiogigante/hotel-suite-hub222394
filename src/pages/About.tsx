import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { Card, CardContent } from '@/components/ui/card';
import { CheckCircle, Award, Users, Star, MapPin, Phone, Mail } from 'lucide-react';
import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';
import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/i18n';

const About = () => {
  const { hotelId } = useHotel();
  const [settings, setSettings] = useState<any>(null);
  const { t } = useI18n();

  useEffect(() => {
    (async () => {
      if (!hotelId) { setSettings(null); return; }
      try {
        const res = await functionsApi.getHotelSettings(hotelId);
        setSettings(res?.data || null);
      } catch { setSettings(null); }
    })();
  }, [hotelId]);

  const features = [
    { icon: Award, title: 'Excelência em Serviços', description: 'Atendimento personalizado 24 horas por dia' },
    { icon: Star, title: 'Avaliação 5 Estrelas', description: 'Reconhecido pelos melhores sites de viagem' },
    { icon: Users, title: 'Equipe Experiente', description: 'Profissionais qualificados e dedicados' },
    { icon: CheckCircle, title: 'Qualidade Garantida', description: 'Certificações internacionais de hospitalidade' }
  ];

  return (
    <div className="min-h-screen">
      <Navbar />
      
      <main className="pt-16">
        {/* Hero Section */}
        <section className="py-20 bg-gradient-hero text-white">
          <div className="container mx-auto px-4 text-center">
            <h1 className="text-4xl md:text-6xl font-bold mb-6 animate-fade-in">
              Sobre Nosso Hotel
            </h1>
            <p className="text-xl max-w-3xl mx-auto animate-fade-in" style={{animationDelay: '0.2s'}}>
              {settings?.address ? (
                <span className="inline-flex items-center gap-2 justify-center">
                  <MapPin className="w-5 h-5" />
                  {settings.address} {settings.city ? `• ${settings.city}` : ''} {settings.state ? `- ${settings.state}` : ''}
                </span>
              ) : (
                'Uma experiência única de hospitalidade, combinando tradição e modernidade para proporcionar momentos inesquecíveis.'
              )}
            </p>
          </div>
        </section>

        {/* Story Section */}
        <section className="py-20 bg-background">
          <div className="container mx-auto px-4">
            <div className="grid md:grid-cols-2 gap-12 items-center">
              <div className="animate-fade-in">
                <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-6">
                  Nossa História
                </h2>
                <div className="space-y-4 text-muted-foreground leading-relaxed">
                  <p>
                    {settings?.contact_phone && (
                      <span className="inline-flex items-center gap-2 mr-4"><Phone className="w-4 h-4" /> {settings.contact_phone}</span>
                    )}
                    {settings?.contact_email && (
                      <span className="inline-flex items-center gap-2"><Mail className="w-4 h-4" /> {settings.contact_email}</span>
                    )}
                  </p>
                  <p>
                    {settings?.address ? (
                      <>Endereço: {settings.address}{settings.city ? `, ${settings.city}` : ''}{settings.state ? ` - ${settings.state}` : ''}{settings.country ? `, ${settings.country}` : ''}.</>
                    ) : (
                      'Nossa equipe está pronta para te receber com conforto e atenção aos detalhes.'
                    )}
                  </p>
                </div>
              </div>
              
              <div className="animate-scale-in">
                <Card className="overflow-hidden shadow-elegant hover-scale">
                  <div className="aspect-video bg-gradient-subtle flex items-center justify-center">
                    <div className="text-center text-muted-foreground">
                      <Award className="w-16 h-16 mx-auto mb-4 text-primary" />
                      <p className="text-sm">Imagem do Hotel</p>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="py-20 bg-muted/50">
          <div className="container mx-auto px-4">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4 animate-fade-in">
                Por Que Escolher Nosso Hotel?
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto animate-fade-in" style={{animationDelay: '0.2s'}}>
                Descubra os diferenciais que tornam nossa hospedagem uma experiência única
              </p>
            </div>
            
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
              {features.map((feature, index) => (
                <Card 
                  key={index} 
                  className="text-center p-6 hover-scale animate-fade-in border-border/50 hover:shadow-elegant transition-elegant"
                  style={{animationDelay: `${index * 0.1}s`}}
                >
                  <CardContent className="space-y-4">
                    <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
                      <feature.icon className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="font-semibold text-foreground">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="py-20 bg-background">
          <div className="container mx-auto px-4">
            <div className="grid md:grid-cols-4 gap-8 text-center">
              {[
                { number: '38+', label: 'Anos de Experiência' },
                { number: '50k+', label: 'Hóspedes Satisfeitos' },
                { number: '150+', label: 'Quartos Disponíveis' },
                { number: '4.9/5', label: 'Avaliação Média' }
              ].map((stat, index) => (
                <div 
                  key={index} 
                  className="animate-scale-in hover-scale"
                  style={{animationDelay: `${index * 0.2}s`}}
                >
                  <div className="text-4xl md:text-5xl font-bold text-primary mb-2">
                    {stat.number}
                  </div>
                  <div className="text-muted-foreground font-medium">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default About;

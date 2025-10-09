import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { MapPin, Phone, Mail, Clock, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';

import { useI18n } from '@/i18n';

const Contact = () => {
  const { toast } = useToast();
  const { hotelId } = useHotel();
  const [isSubmitting, setIsSubmitting] = useState(false);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Simular envio
    setTimeout(() => {
      setIsSubmitting(false);
      toast({
        title: "Mensagem enviada!",
        description: "Entraremos em contato em breve.",
      });
    }, 2000);
  };

  const contactInfo = [
    {
      icon: MapPin,
      title: 'Endereço',
      content: settings?.address ? `${settings.address}${settings.city ? '\n' + settings.city : ''}${settings.state ? '/' + settings.state : ''}${settings.country ? '\n' + settings.country : ''}` : '—'
    },
    {
      icon: Phone,
      title: 'Telefone',
      content: settings?.contact_phone || '—'
    },
    {
      icon: Mail,
      title: 'E-mail',
      content: settings?.contact_email || '—'
    },
    {
      icon: Clock,
      title: 'Horário',
      content: 'Recepção: 24 horas\nReservas: 8h às 22h'
    }
  ];

  return (
    <div className="min-h-screen">
      <Navbar />
      
      <main className="pt-16">
        {/* Hero Section */}
        <section className="py-20 bg-gradient-hero text-white">
          <div className="container mx-auto px-4 text-center">
            <h1 className="text-4xl md:text-6xl font-bold mb-6 animate-fade-in">
              Entre em Contato
            </h1>
            <p className="text-xl max-w-3xl mx-auto animate-fade-in" style={{animationDelay: '0.2s'}}>
              Estamos aqui para ajudar! Entre em contato conosco e teremos prazer 
              em esclarecer suas dúvidas e atender suas necessidades.
            </p>
          </div>
        </section>

        {/* Contact Form & Info */}
        <section className="py-20 bg-background">
          <div className="container mx-auto px-4">
            <div className="grid lg:grid-cols-2 gap-12">
              {/* Contact Form */}
              <Card className="animate-fade-in shadow-elegant">
                <CardHeader>
                  <CardTitle className="text-2xl text-center">Envie sua Mensagem</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="name">Nome Completo</Label>
                        <Input id="name" required className="border-border/50" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email">E-mail</Label>
                        <Input id="email" type="email" required className="border-border/50" />
                      </div>
                    </div>
                    
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="phone">Telefone</Label>
                        <Input id="phone" className="border-border/50" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="subject">Assunto</Label>
                        <Input id="subject" required className="border-border/50" />
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="message">Mensagem</Label>
                      <Textarea 
                        id="message" 
                        rows={5} 
                        required 
                        className="border-border/50 resize-none"
                        placeholder="Descreva como podemos ajudá-lo..."
                      />
                    </div>
                    
                    <Button 
                      type="submit" 
                      className="w-full bg-primary hover:bg-primary-hover text-primary-foreground"
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? (
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                          Enviando...
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Send className="w-4 h-4" />
                          Enviar Mensagem
                        </div>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Contact Information */}
              <div className="space-y-8">
                <div className="animate-fade-in" style={{animationDelay: '0.2s'}}>
                  <h2 className="text-2xl font-bold text-foreground mb-6">
                    Informações de Contato
                  </h2>
                  <p className="text-muted-foreground mb-8">
                    Nossa equipe está sempre disponível para atendê-lo. 
                    Escolha a melhor forma de entrar em contato conosco.
                  </p>
                </div>

                <div className="space-y-6">
                  {contactInfo.map((info, index) => (
                    <Card 
                      key={index} 
                      className="hover-scale animate-fade-in border-border/50 hover:shadow-elegant transition-elegant"
                      style={{animationDelay: `${0.3 + index * 0.1}s`}}
                    >
                      <CardContent className="flex items-start gap-4 p-6">
                        <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                          <info.icon className="w-6 h-6 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-foreground mb-2">{info.title}</h3>
                          <p className="text-muted-foreground whitespace-pre-line">{info.content}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {/* Map Placeholder */}
                <Card className="animate-fade-in hover-scale" style={{animationDelay: '0.7s'}}>
                  <CardContent className="p-0">
                    <div className="aspect-video bg-gradient-subtle flex items-center justify-center">
                      <div className="text-center text-muted-foreground">
                        <MapPin className="w-16 h-16 mx-auto mb-4 text-primary" />
                        <p className="text-sm">Mapa da Localização</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Contact;

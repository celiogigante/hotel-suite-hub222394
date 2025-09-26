import { useState } from 'react';
import { Calendar, Users, MapPin, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

export const ReservationForm = () => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    checkIn: '',
    checkOut: '',
    guests: '',
    roomType: '',
    name: '',
    email: '',
    phone: '',
    requests: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Simular envio
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      toast({
        title: "Reserva enviada com sucesso!",
        description: "Nossa equipe entrará em contato em breve para confirmar os detalhes.",
      });
      
      // Limpar formulário
      setFormData({
        checkIn: '',
        checkOut: '',
        guests: '',
        roomType: '',
        name: '',
        email: '',
        phone: '',
        requests: ''
      });
    } catch (error) {
      toast({
        title: "Erro ao enviar reserva",
        description: "Tente novamente em alguns instantes.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="reservation" className="py-20 px-4 sm:px-6 lg:px-8 bg-muted/30 scroll-mt-16">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12 animate-fade-in">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            Faça Sua <span className="text-gradient">Reserva</span>
          </h2>
          <p className="text-xl text-muted-foreground">
            Preencha os dados abaixo e garante já sua estadia conosco
          </p>
        </div>

        <Card className="shadow-elegant animate-scale-in border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Calendar className="w-6 h-6 text-primary" />
              <span>Dados da Reserva</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Dates and Room Info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="checkIn">Data de Entrada</Label>
                  <Input
                    id="checkIn"
                    type="date"
                    value={formData.checkIn}
                    onChange={(e) => setFormData({...formData, checkIn: e.target.value})}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="checkOut">Data de Saída</Label>
                  <Input
                    id="checkOut"
                    type="date"
                    value={formData.checkOut}
                    onChange={(e) => setFormData({...formData, checkOut: e.target.value})}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="guests">Número de Hóspedes</Label>
                  <Select value={formData.guests} onValueChange={(value) => setFormData({...formData, guests: value})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 Pessoa</SelectItem>
                      <SelectItem value="2">2 Pessoas</SelectItem>
                      <SelectItem value="3">3 Pessoas</SelectItem>
                      <SelectItem value="4">4 Pessoas</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Room Type */}
              <div className="space-y-2">
                <Label htmlFor="roomType">Tipo de Quarto</Label>
                <Select value={formData.roomType} onValueChange={(value) => setFormData({...formData, roomType: value})}>
                  <SelectTrigger>
                    <SelectValue placeholder="Escolha o tipo de quarto" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="standard">Quarto Standard - R$ 180/noite</SelectItem>
                    <SelectItem value="suite">Suíte Presidencial - R$ 450/noite</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Personal Info */}
              <div className="border-t border-border pt-6">
                <h3 className="text-lg font-semibold mb-4 flex items-center">
                  <Users className="w-5 h-5 mr-2 text-primary" />
                  Dados Pessoais
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Nome Completo</Label>
                    <Input
                      id="name"
                      type="text"
                      placeholder="Seu nome completo"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">E-mail</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="seu@email.com"
                      value={formData.email}
                      onChange={(e) => setFormData({...formData, email: e.target.value})}
                      required
                    />
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <Label htmlFor="phone">Telefone</Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="(00) 00000-0000"
                    value={formData.phone}
                    onChange={(e) => setFormData({...formData, phone: e.target.value})}
                    required
                  />
                </div>
              </div>

              {/* Special Requests */}
              <div className="space-y-2">
                <Label htmlFor="requests">Solicitações Especiais (Opcional)</Label>
                <Textarea
                  id="requests"
                  placeholder="Alguma solicitação especial para sua estadia?"
                  value={formData.requests}
                  onChange={(e) => setFormData({...formData, requests: e.target.value})}
                  rows={3}
                />
              </div>

              {/* Summary */}
              <div className="bg-muted/50 p-6 rounded-lg">
                <h3 className="font-semibold mb-4 flex items-center">
                  <CreditCard className="w-5 h-5 mr-2 text-primary" />
                  Resumo da Reserva
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Tipo de quarto:</span>
                    <span>{formData.roomType ? (formData.roomType === 'standard' ? 'Quarto Standard' : 'Suíte Presidencial') : 'Não selecionado'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Hóspedes:</span>
                    <span>{formData.guests || 'Não selecionado'}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-lg pt-2 border-t">
                    <span>Total estimado:</span>
                    <span className="text-primary">
                      {formData.roomType ? 
                        `R$ ${formData.roomType === 'standard' ? '180' : '450'}/noite` : 
                        'R$ 0'
                      }
                    </span>
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <Button 
                type="submit" 
                size="lg" 
                disabled={isSubmitting}
                className="w-full bg-primary hover:bg-primary-hover text-primary-foreground shadow-elegant hover-scale disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                    Processando...
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-5 h-5" />
                    Confirmar Reserva
                  </div>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </section>
  );
};
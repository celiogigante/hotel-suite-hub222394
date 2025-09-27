import { useEffect, useMemo, useState } from 'react';
import { Calendar, Users, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useHotel } from '@/hooks/useHotel';
import { supabase } from '@/integrations/supabase/client';
import { createReservation, computePricing, enumerateNights } from '@/lib/reservations';

export const ReservationForm = () => {
  const { toast } = useToast();
  const { hotelId } = useHotel();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [roomTypes, setRoomTypes] = useState<{ id: string; name: string; base_price: number; max_guests: number }[]>([]);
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

  const nights = useMemo(() => enumerateNights(formData.checkIn, formData.checkOut).length, [formData.checkIn, formData.checkOut]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!hotelId) return;
      const { data, error } = await (supabase as any)
        .from('room_types')
        .select('id,name,base_price,max_guests,is_active,published')
        .eq('hotel_id', hotelId)
        .eq('is_active', true)
        .eq('published', true)
        .order('base_price', { ascending: true });
      if (!active) return;
      if (error) {
        toast({ title: 'Erro ao carregar tipos de quarto', description: error.message, variant: 'destructive' });
      } else {
        setRoomTypes((data || []).map((r: any) => ({ id: r.id, name: r.name, base_price: r.base_price, max_guests: r.max_guests })));
      }
    };
    load();
    return () => { active = false; };
  }, [hotelId, toast]);

  const selectedType = roomTypes.find(rt => rt.id === formData.roomType) || null;
  const maxGuests = selectedType?.max_guests || 4;

  const [pricePreview, setPricePreview] = useState<{ total: number; nightly: number } | null>(null);
  useEffect(() => {
    let mounted = true;
    const update = async () => {
      setPricePreview(null);
      if (!hotelId || !formData.roomType || !formData.checkIn || !formData.checkOut) return;
      try {
        const { items, total, base_price } = await computePricing(hotelId, formData.roomType, formData.checkIn, formData.checkOut);
        if (!mounted) return;
        const nightly = items.length > 0 ? Math.round((total / items.length) * 100) / 100 : base_price;
        setPricePreview({ total, nightly });
      } catch (_) {
        // ignore preview errors
      }
    };
    update();
    return () => { mounted = false; };
  }, [hotelId, formData.roomType, formData.checkIn, formData.checkOut]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hotelId) {
      toast({ title: 'Hotel não encontrado', description: 'Nenhum hotel ativo configurado.', variant: 'destructive' });
      return;
    }
    if (!formData.roomType) {
      toast({ title: 'Selecione um tipo de quarto', variant: 'destructive' });
      return;
    }
    if (!formData.checkIn || !formData.checkOut || enumerateNights(formData.checkIn, formData.checkOut).length <= 0) {
      toast({ title: 'Período inválido', description: 'Verifique as datas de entrada e saída.', variant: 'destructive' });
      return;
    }
    setIsSubmitting(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const res = await createReservation({
        hotelId,
        roomTypeId: formData.roomType,
        checkIn: formData.checkIn,
        checkOut: formData.checkOut,
        guests: parseInt(formData.guests || '1', 10),
        notes: formData.requests || null,
        customer: { email: formData.email, name: formData.name, phone: formData.phone },
        userId: session.session?.user?.id ?? null,
      });

      toast({
        title: 'Reserva criada!',
        description: `Número de noites: ${res.nights} • Total: R$ ${res.total.toFixed(2)}\nCódigo: ${res.reservation_id}`,
      });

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
      setPricePreview(null);
    } catch (error: any) {
      toast({
        title: 'Erro ao criar reserva',
        description: error?.message || 'Tente novamente em alguns instantes.',
        variant: 'destructive',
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
            Preencha os dados abaixo e garanta sua estadia conosco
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
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="checkIn">Data de Entrada</Label>
                  <Input
                    id="checkIn"
                    type="date"
                    value={formData.checkIn}
                    onChange={(e) => setFormData({ ...formData, checkIn: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="checkOut">Data de Saída</Label>
                  <Input
                    id="checkOut"
                    type="date"
                    value={formData.checkOut}
                    onChange={(e) => setFormData({ ...formData, checkOut: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="guests">Número de Hóspedes</Label>
                  <Select value={formData.guests} onValueChange={(value) => setFormData({ ...formData, guests: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: Math.max(1, Math.min(8, maxGuests)) }).map((_, i) => (
                        <SelectItem key={i + 1} value={String(i + 1)}>{i + 1} {i + 1 === 1 ? 'Pessoa' : 'Pessoas'}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="roomType">Tipo de Quarto</Label>
                <Select value={formData.roomType} onValueChange={(value) => setFormData({ ...formData, roomType: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Escolha o tipo de quarto" />
                  </SelectTrigger>
                  <SelectContent>
                    {roomTypes.length === 0 ? (
                      <div className="px-3 py-2 text-sm text-muted-foreground">Nenhum tipo de quarto disponível</div>
                    ) : (
                      roomTypes.map(rt => (
                        <SelectItem key={rt.id} value={rt.id}>{rt.name} - R$ {rt.base_price.toFixed(2)}/noite</SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>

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
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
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
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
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
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="requests">Solicitações Especiais (Opcional)</Label>
                <Textarea
                  id="requests"
                  placeholder="Alguma solicitação especial para sua estadia?"
                  value={formData.requests}
                  onChange={(e) => setFormData({ ...formData, requests: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="bg-muted/50 p-6 rounded-lg">
                <h3 className="font-semibold mb-4 flex items-center">
                  <CreditCard className="w-5 h-5 mr-2 text-primary" />
                  Resumo da Reserva
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Tipo de quarto:</span>
                    <span>{selectedType ? selectedType.name : 'Não selecionado'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Noites:</span>
                    <span>{nights > 0 ? nights : '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Hóspedes:</span>
                    <span>{formData.guests || 'Não selecionado'}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-lg pt-2 border-t">
                    <span>Total estimado:</span>
                    <span className="text-primary">
                      {pricePreview ? `R$ ${pricePreview.total.toFixed(2)}` : selectedType ? `R$ ${(selectedType.base_price * Math.max(0, nights)).toFixed(2)}` : 'R$ 0,00'}
                    </span>
                  </div>
                </div>
              </div>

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

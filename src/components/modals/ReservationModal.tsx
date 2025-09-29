import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useHotel } from '@/hooks/useHotel';
import { supabase } from '@/integrations/supabase/client';
import { createReservation, computePricing, enumerateNights } from '@/lib/reservations';
import { Calendar, Users, CreditCard, User, Mail, Phone, Lock, IdCard } from 'lucide-react';
import { z } from 'zod';

const reservationSchema = z.object({
  checkIn: z.string().min(1, "Data de entrada é obrigatória"),
  checkOut: z.string().min(1, "Data de saída é obrigatória"),
  guests: z.string().min(1, "Número de hóspedes é obrigatório"),
  roomType: z.string().min(1, "Tipo de quarto é obrigatório"),
  name: z.string().trim().min(2, "Nome deve ter pelo menos 2 caracteres").max(100, "Nome muito longo"),
  email: z.string().trim().email("E-mail inválido").max(255, "E-mail muito longo"),
  phone: z.string().trim().min(10, "Telefone deve ter pelo menos 10 dígitos").max(15, "Telefone muito longo"),
  whatsapp: z.string().trim().min(10, "WhatsApp deve ter pelo menos 10 dígitos").max(15, "WhatsApp muito longo"),
  cpf: z.string().trim().regex(/^\d{3}\.\d{3}\.\d{3}-\d{2}$|^\d{11}$/, "CPF inválido"),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres").max(50, "Senha muito longa"),
  confirmPassword: z.string().min(6, "Confirmação de senha é obrigatória"),
  requests: z.string().max(1000, "Solicitações muito longas").optional()
}).refine((data) => data.password === data.confirmPassword, {
  message: "Senhas não coincidem",
  path: ["confirmPassword"]
});

interface ReservationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ReservationModal = ({ open, onOpenChange }: ReservationModalProps) => {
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
    whatsapp: '',
    cpf: '',
    password: '',
    confirmPassword: '',
    requests: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pricePreview, setPricePreview] = useState<{ total: number; nightly: number } | null>(null);

  // Load room types
  useEffect(() => {
    if (!hotelId || !open) return;
    
    const loadRoomTypes = async () => {
      const { data, error } = await supabase
        .from('room_types')
        .select('id,name,base_price,max_guests')
        .eq('hotel_id', hotelId)
        .eq('is_active', true)
        .eq('published', true)
        .order('base_price', { ascending: true });
      
      if (error) {
        toast({ title: 'Erro', description: 'Erro ao carregar tipos de quarto', variant: 'destructive' });
      } else {
        setRoomTypes(data || []);
      }
    };

    loadRoomTypes();
  }, [hotelId, open, toast]);

  // Calculate price preview
  useEffect(() => {
    const updatePricing = async () => {
      if (!hotelId || !formData.roomType || !formData.checkIn || !formData.checkOut) {
        setPricePreview(null);
        return;
      }

      try {
        const { total, items } = await computePricing(hotelId, formData.roomType, formData.checkIn, formData.checkOut);
        const nightly = items.length > 0 ? Math.round((total / items.length) * 100) / 100 : 0;
        setPricePreview({ total, nightly });
      } catch (err) {
        setPricePreview(null);
      }
    };

    updatePricing();
  }, [hotelId, formData.roomType, formData.checkIn, formData.checkOut]);

  const selectedType = roomTypes.find(rt => rt.id === formData.roomType);
  const nights = formData.checkIn && formData.checkOut ? enumerateNights(formData.checkIn, formData.checkOut).length : 0;

  const formatCPF = (value: string) => {
    const cleaned = value.replace(/\D/g, '');
    const match = cleaned.match(/^(\d{3})(\d{3})(\d{3})(\d{2})$/);
    if (match) {
      return `${match[1]}.${match[2]}.${match[3]}-${match[4]}`;
    }
    return cleaned;
  };

  const formatPhone = (value: string) => {
    const cleaned = value.replace(/\D/g, '');
    const match = cleaned.match(/^(\d{2})(\d{4,5})(\d{4})$/);
    if (match) {
      return `(${match[1]}) ${match[2]}-${match[3]}`;
    }
    return cleaned;
  };

  const handleInputChange = (field: string, value: string) => {
    let formattedValue = value;
    
    if (field === 'cpf') {
      formattedValue = formatCPF(value);
    } else if (field === 'phone' || field === 'whatsapp') {
      formattedValue = formatPhone(value);
    }
    
    setFormData(prev => ({ ...prev, [field]: formattedValue }));
    
    // Clear error for this field
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    try {
      // Validate form
      reservationSchema.parse(formData);
      
      if (!hotelId) {
        toast({ title: 'Erro', description: 'Hotel não encontrado', variant: 'destructive' });
        return;
      }

      if (nights <= 0) {
        toast({ title: 'Erro', description: 'Período de reserva inválido', variant: 'destructive' });
        return;
      }

      setIsSubmitting(true);

      // First, create the user account
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            full_name: formData.name,
            phone: formData.phone,
            whatsapp: formData.whatsapp,
            cpf: formData.cpf
          }
        }
      });

      if (authError) {
        throw new Error(`Erro ao criar conta: ${authError.message}`);
      }

      // Create reservation
      const reservationResult = await createReservation({
        hotelId,
        roomTypeId: formData.roomType,
        checkIn: formData.checkIn,
        checkOut: formData.checkOut,
        guests: parseInt(formData.guests),
        notes: formData.requests || null,
        customer: {
          email: formData.email,
          name: formData.name,
          phone: formData.phone,
          whatsapp: formData.whatsapp,
          cpf: formData.cpf
        },
        userId: authData.user?.id || null
      });

      toast({
        title: 'Reserva criada com sucesso!',
        description: `Código: ${reservationResult.reservation_id} | Total: R$ ${reservationResult.total.toFixed(2)}`,
      });

      // Reset form and close modal
      setFormData({
        checkIn: '',
        checkOut: '',
        guests: '',
        roomType: '',
        name: '',
        email: '',
        phone: '',
        whatsapp: '',
        cpf: '',
        password: '',
        confirmPassword: '',
        requests: ''
      });
      setPricePreview(null);
      onOpenChange(false);

    } catch (error: any) {
      if (error.errors) {
        // Zod validation errors
        const newErrors: Record<string, string> = {};
        error.errors.forEach((err: any) => {
          if (err.path) {
            newErrors[err.path[0]] = err.message;
          }
        });
        setErrors(newErrors);
      } else {
        toast({
          title: 'Erro ao criar reserva',
          description: error.message || 'Tente novamente',
          variant: 'destructive'
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-primary">
            Nova Reserva Profissional
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Dados da Reserva */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              Dados da Reserva
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="checkIn">Data de Entrada *</Label>
                <Input
                  id="checkIn"
                  type="date"
                  value={formData.checkIn}
                  onChange={(e) => handleInputChange('checkIn', e.target.value)}
                  className={errors.checkIn ? 'border-destructive' : ''}
                />
                {errors.checkIn && <p className="text-sm text-destructive">{errors.checkIn}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="checkOut">Data de Saída *</Label>
                <Input
                  id="checkOut"
                  type="date"
                  value={formData.checkOut}
                  onChange={(e) => handleInputChange('checkOut', e.target.value)}
                  className={errors.checkOut ? 'border-destructive' : ''}
                />
                {errors.checkOut && <p className="text-sm text-destructive">{errors.checkOut}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="guests">Hóspedes *</Label>
                <Select value={formData.guests} onValueChange={(value) => handleInputChange('guests', value)}>
                  <SelectTrigger className={errors.guests ? 'border-destructive' : ''}>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: selectedType?.max_guests || 4 }).map((_, i) => (
                      <SelectItem key={i + 1} value={String(i + 1)}>
                        {i + 1} {i + 1 === 1 ? 'Pessoa' : 'Pessoas'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.guests && <p className="text-sm text-destructive">{errors.guests}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="roomType">Tipo de Quarto *</Label>
              <Select value={formData.roomType} onValueChange={(value) => handleInputChange('roomType', value)}>
                <SelectTrigger className={errors.roomType ? 'border-destructive' : ''}>
                  <SelectValue placeholder="Escolha o tipo de quarto" />
                </SelectTrigger>
                <SelectContent>
                  {roomTypes.map(rt => (
                    <SelectItem key={rt.id} value={rt.id}>
                      {rt.name} - R$ {rt.base_price.toFixed(2)}/noite
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.roomType && <p className="text-sm text-destructive">{errors.roomType}</p>}
            </div>
          </div>

          {/* Dados Pessoais */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              Dados Pessoais
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nome Completo *</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Nome completo"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  className={errors.name ? 'border-destructive' : ''}
                />
                {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="cpf">CPF *</Label>
                <div className="relative">
                  <IdCard className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="cpf"
                    type="text"
                    placeholder="000.000.000-00"
                    value={formData.cpf}
                    onChange={(e) => handleInputChange('cpf', e.target.value)}
                    className={`pl-10 ${errors.cpf ? 'border-destructive' : ''}`}
                    maxLength={14}
                  />
                </div>
                {errors.cpf && <p className="text-sm text-destructive">{errors.cpf}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">E-mail *</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="seu@email.com"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  className={`pl-10 ${errors.email ? 'border-destructive' : ''}`}
                />
              </div>
              {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone *</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="(00) 00000-0000"
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', e.target.value)}
                    className={`pl-10 ${errors.phone ? 'border-destructive' : ''}`}
                    maxLength={15}
                  />
                </div>
                {errors.phone && <p className="text-sm text-destructive">{errors.phone}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="whatsapp">WhatsApp *</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="whatsapp"
                    type="tel"
                    placeholder="(00) 00000-0000"
                    value={formData.whatsapp}
                    onChange={(e) => handleInputChange('whatsapp', e.target.value)}
                    className={`pl-10 ${errors.whatsapp ? 'border-destructive' : ''}`}
                    maxLength={15}
                  />
                </div>
                {errors.whatsapp && <p className="text-sm text-destructive">{errors.whatsapp}</p>}
              </div>
            </div>
          </div>

          {/* Dados de Acesso */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Lock className="w-5 h-5 text-primary" />
              Dados de Acesso
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="password">Senha *</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Mínimo 6 caracteres"
                  value={formData.password}
                  onChange={(e) => handleInputChange('password', e.target.value)}
                  className={errors.password ? 'border-destructive' : ''}
                />
                {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirmar Senha *</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="Repita a senha"
                  value={formData.confirmPassword}
                  onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                  className={errors.confirmPassword ? 'border-destructive' : ''}
                />
                {errors.confirmPassword && <p className="text-sm text-destructive">{errors.confirmPassword}</p>}
              </div>
            </div>
          </div>

          {/* Solicitações */}
          <div className="space-y-2">
            <Label htmlFor="requests">Solicitações Especiais</Label>
            <Textarea
              id="requests"
              placeholder="Alguma solicitação especial?"
              value={formData.requests}
              onChange={(e) => handleInputChange('requests', e.target.value)}
              rows={3}
              className={errors.requests ? 'border-destructive' : ''}
            />
            {errors.requests && <p className="text-sm text-destructive">{errors.requests}</p>}
          </div>

          {/* Resumo */}
          {pricePreview && (
            <div className="bg-muted/50 p-4 rounded-lg">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-primary" />
                Resumo da Reserva
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Tipo de quarto:</span>
                  <span>{selectedType?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span>Noites:</span>
                  <span>{nights}</span>
                </div>
                <div className="flex justify-between">
                  <span>Hóspedes:</span>
                  <span>{formData.guests}</span>
                </div>
                <div className="flex justify-between font-semibold text-lg pt-2 border-t">
                  <span>Total:</span>
                  <span className="text-primary">R$ {pricePreview.total.toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Botões */}
          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="flex-1"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 bg-primary hover:bg-primary-hover"
            >
              {isSubmitting ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  Criando...
                </div>
              ) : (
                'Criar Reserva'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
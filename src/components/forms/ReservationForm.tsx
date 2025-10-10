import { useEffect, useMemo, useState } from 'react';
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
import { useI18n } from '@/i18n';

export const ReservationForm = () => {
  const { toast } = useToast();
  const { t } = useI18n();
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
    password: '',
    confirmPassword: '',
    requests: ''
  });
  const [formErrors, setFormErrors] = useState<{ password?: string; confirmPassword?: string }>({});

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
        toast({ title: t('reservation.errors.loadTypes'), description: error.message, variant: 'destructive' });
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
      toast({ title: t('reservation.errors.noHotelTitle'), description: t('reservation.errors.noHotelDesc'), variant: 'destructive' });
      return;
    }
    if (!formData.roomType) {
      toast({ title: t('reservation.errors.selectRoomType'), variant: 'destructive' });
      return;
    }
    if (!formData.checkIn || !formData.checkOut || enumerateNights(formData.checkIn, formData.checkOut).length <= 0) {
      toast({ title: t('reservation.errors.invalidPeriodTitle'), description: t('reservation.errors.invalidPeriodDesc'), variant: 'destructive' });
      return;
    }

    const passwordValue = (formData.password || '').trim();
    const confirmPasswordValue = (formData.confirmPassword || '').trim();
    if (passwordValue.length < 6) {
      const message = t('reservation.errors.passwordTooShort');
      setFormErrors((prev) => ({ ...prev, password: message }));
      toast({ title: t('reservation.errors.createTitle'), description: message, variant: 'destructive' });
      return;
    }
    if (passwordValue !== confirmPasswordValue) {
      const message = t('reservation.errors.passwordMismatch');
      setFormErrors((prev) => ({ ...prev, confirmPassword: message }));
      toast({ title: t('reservation.errors.createTitle'), description: message, variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    setFormErrors({});
    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedPhone = formData.phone.trim();
    const trimmedRequests = formData.requests.trim();

    try {
      let sessionData: any = null;
      try { sessionData = (await supabase.auth.getSession()).data; } catch { sessionData = null; }
      let userId: string | null = sessionData?.session?.user?.id ?? null;

      const emailForAuth = trimmedEmail.toLowerCase();
      const passwordForAuth = passwordValue;

      const ensureUserId = async (): Promise<string | null> => {
        const attemptSignIn = async () => {
          const { data, error } = await supabase.auth.signInWithPassword({ email: emailForAuth, password: passwordForAuth });
          return { data, error };
        };

        const signInResult = await attemptSignIn();
        if (!signInResult.error && signInResult.data?.user) {
          return signInResult.data.user.id;
        }
        if (signInResult.error) {
          const msg = signInResult.error.message?.toLowerCase() || '';
          if (msg.includes('email not confirmed')) {
            throw new Error(t('reservation.errors.emailNotConfirmed'));
          }
        }

        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email: emailForAuth,
          password: passwordForAuth,
          options: {
            data: {
              full_name: trimmedName,
              phone: trimmedPhone,
              origin: 'public_reservation',
            },
          },
        });

        if (signUpError) {
          if (signUpError.code === 'user_already_registered') {
            const retry = await attemptSignIn();
            if (retry.error || !retry.data?.user) {
              if (retry.error?.message?.toLowerCase().includes('email not confirmed')) {
                throw new Error(t('reservation.errors.emailNotConfirmed'));
              }
              throw new Error(t('reservation.errors.accountExistsWrongPassword'));
            }
            return retry.data.user.id;
          }
          throw new Error(signUpError.message);
        }

        return signUpData?.user?.id ?? null;
      };

      if (!userId) {
        userId = await ensureUserId();
      }

      const res = await createReservation({
        hotelId,
        roomTypeId: formData.roomType,
        checkIn: formData.checkIn,
        checkOut: formData.checkOut,
        guests: parseInt(formData.guests || '1', 10),
        notes: trimmedRequests || null,
        customer: { email: emailForAuth, name: trimmedName || formData.email, phone: trimmedPhone || null },
        userId,
      });

      toast({
        title: t('reservation.successTitle'),
        description: `${t('reservation.nights')}: ${res.nights} • ${t('reservation.total')}: R$ ${res.total.toFixed(2)}\n${t('reservation.code')}: ${res.reservation_id}`,
      });

      setFormData({
        checkIn: '',
        checkOut: '',
        guests: '',
        roomType: '',
        name: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
        requests: ''
      });
      setPricePreview(null);
      setFormErrors({});
    } catch (error: any) {
      toast({
        title: t('reservation.errors.createTitle'),
        description: error?.message || t('reservation.errors.tryAgain'),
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
            {t('reservation.titlePrefix')} <span className="text-primary">{t('reservation.titleHighlight')}</span>
          </h2>
          <p className="text-xl text-white">
            {t('reservation.subtitle')}
          </p>
        </div>

        <Card className="shadow-elegant animate-scale-in border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Calendar className="w-6 h-6 text-primary" />
              <span>{t('reservation.formTitle')}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="checkIn">{t('reservation.checkIn')}</Label>
                  <Input
                    id="checkIn"
                    type="date"
                    value={formData.checkIn}
                    onChange={(e) => setFormData({ ...formData, checkIn: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="checkOut">{t('reservation.checkOut')}</Label>
                  <Input
                    id="checkOut"
                    type="date"
                    value={formData.checkOut}
                    onChange={(e) => setFormData({ ...formData, checkOut: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="guests">{t('reservation.guests')}</Label>
                  <Select value={formData.guests} onValueChange={(value) => setFormData({ ...formData, guests: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder={t('reservation.select')} />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: Math.max(1, Math.min(8, maxGuests)) }).map((_, i) => (
                        <SelectItem key={i + 1} value={String(i + 1)}>{i + 1} {i + 1 === 1 ? t('reservation.person') : t('reservation.people')}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="roomType">{t('reservation.roomType')}</Label>
                <Select value={formData.roomType} onValueChange={(value) => setFormData({ ...formData, roomType: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder={t('reservation.chooseRoomType')} />
                  </SelectTrigger>
                  <SelectContent>
                    {roomTypes.length === 0 ? (
                      <div className="px-3 py-2 text-sm text-muted-foreground">{t('reservation.noRoomTypes')}</div>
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
                  {t('reservation.personalData')}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">{t('reservation.fullName')}</Label>
                    <Input
                      id="name"
                      type="text"
                      placeholder={t('reservation.fullNamePlaceholder')}
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">{t('reservation.email')}</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder={t('reservation.emailPlaceholder')}
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <Label htmlFor="phone">{t('reservation.phone')}</Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder={t('reservation.phonePlaceholder')}
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    required
                  />
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="password">{t('reservation.password')}</Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder={t('reservation.passwordPlaceholder')}
                      value={formData.password}
                      onChange={(e) => {
                        setFormData((prev) => ({ ...prev, password: e.target.value }));
                        if (formErrors.password) setFormErrors((prev) => ({ ...prev, password: undefined }));
                      }}
                      minLength={6}
                      required
                    />
                    {formErrors.password && <p className="text-sm text-destructive">{formErrors.password}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">{t('reservation.confirmPassword')}</Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      placeholder={t('reservation.confirmPasswordPlaceholder')}
                      value={formData.confirmPassword}
                      onChange={(e) => {
                        setFormData((prev) => ({ ...prev, confirmPassword: e.target.value }));
                        if (formErrors.confirmPassword) setFormErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                      }}
                      minLength={6}
                      required
                    />
                    {formErrors.confirmPassword && <p className="text-sm text-destructive">{formErrors.confirmPassword}</p>}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="requests">{t('reservation.specialRequests')}</Label>
                <Textarea
                  id="requests"
                  placeholder={t('reservation.specialRequestsPlaceholder')}
                  value={formData.requests}
                  onChange={(e) => setFormData({ ...formData, requests: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="bg-muted/50 p-6 rounded-lg">
                <h3 className="font-semibold mb-4 flex items-center">
                  <CreditCard className="w-5 h-5 mr-2 text-primary" />
                  {t('reservation.summary')}
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>{t('reservation.summaryRoomType')}</span>
                    <span>{selectedType ? selectedType.name : t('reservation.notSelected')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t('reservation.nights')}</span>
                    <span>{nights > 0 ? nights : '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t('reservation.guests')}</span>
                    <span>{formData.guests || 'Não selecionado'}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-lg pt-2 border-t">
                    <span>{t('reservation.estimatedTotal')}</span>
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
                    {t('reservation.processing')}
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-5 h-5" />
                    {t('reservation.confirm')}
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

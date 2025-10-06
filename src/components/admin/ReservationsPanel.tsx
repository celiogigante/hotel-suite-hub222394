import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import functionsApi from '@/lib/functionsApi';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pendente' },
  { value: 'confirmed', label: 'Confirmada' },
  { value: 'paid', label: 'Paga' },
  { value: 'cancelled', label: 'Cancelada' },
  { value: 'refunded', label: 'Reembolsada' },
] as const;

type ReservationStatus = (typeof STATUS_OPTIONS)[number]['value'];

type ReservationItem = {
  id: string;
  reservation_code: string;
  check_in: string;
  check_out: string;
  guests: number;
  total_amount: number;
  currency: string;
  status: ReservationStatus;
  room_id: string | null;
  room_type_id?: string | null;
  room_type_name?: string | null;
  notes: string | null;
  customer: {
    name: string;
    email: string;
  };
};

type RoomOption = {
  id: string;
  label: string;
  room_type_id?: string | null;
};

type ReservationForm = {
  hotel_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  check_in: string;
  check_out: string;
  guests: string;
  total: string;
  status: ReservationStatus;
  room_type_id?: string;
  room_id: string;
  notes: string;
};

const ITEMS_PER_PAGE = 10;

type ChargeDraft = {
  id: string;
  product_id: string | null;
  description: string;
  quantity: number;
  unit_price: number;
  currency: string;
};

type PaymentStatus = 'approved' | 'pending' | 'rejected' | 'refunded' | 'cancelled';

type PaymentDraft = {
  id: string;
  amount: number;
  currency: string;
  provider: string;
  status: PaymentStatus;
};

const PAYMENT_STATUS_OPTIONS: PaymentStatus[] = ['approved', 'pending', 'rejected', 'refunded', 'cancelled'];

const generateLocalId = () => {
  const globalCrypto = typeof globalThis !== 'undefined' ? (globalThis.crypto as Crypto | undefined) : undefined;
  if (globalCrypto && typeof globalCrypto.randomUUID === 'function') {
    return globalCrypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
};

const createChargeForm = () => ({
  product_id: '',
  description: '',
  unit_price: '',
  quantity: '1',
  currency: 'BRL',
});

const createWalkInPaymentForm = (): { amount: string; currency: string; provider: string; status: PaymentStatus } => ({
  amount: '',
  currency: 'BRL',
  provider: 'caixa',
  status: 'approved',
});

type ChargeFormState = ReturnType<typeof createChargeForm>;
type WalkInPaymentFormState = ReturnType<typeof createWalkInPaymentForm>;

const normalizeReservation = (row: any): ReservationItem => ({
  id: row.id,
  reservation_code: row.reservation_code ?? '',
  check_in: row.check_in ?? '',
  check_out: row.check_out ?? '',
  guests: Number(row.guests ?? 0),
  total_amount: Number(row.total_amount ?? row.total ?? 0),
  currency: row.currency ?? 'BRL',
  status: (row.status ?? 'pending') as ReservationStatus,
  room_id: row.room_id ?? null,
  notes: row.notes ?? null,
  customer: {
    name: row.customers?.full_name ?? row.customer_name ?? '',
    email: row.customers?.email ?? row.customer_email ?? '',
  },
});

const normalizeRoom = (row: any): RoomOption => ({
  id: row.id,
  label: String(row.room_number ?? row.number ?? ''),
});

const createEmptyForm = (hotelId: string): ReservationForm => ({
  hotel_id: hotelId,
  customer_name: '',
  customer_email: '',
  customer_phone: '',
  check_in: '',
  check_out: '',
  guests: '1',
  total: '',
  status: 'pending',
  room_type_id: '',
  room_id: '',
  notes: '',
});

const formatCurrency = (value: number, currency: string) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: currency || 'BRL',
    minimumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);

export default function ReservationsPanel({ hotelId }: { hotelId: string }) {
  const { toast } = useToast();
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [roomTypes, setRoomTypes] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<ReservationForm>(() => createEmptyForm(hotelId));
  const [page, setPage] = useState<number>(1);
  const [innerTab, setInnerTab] = useState<string>('reservas');
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(true);
  const [checkedReservation, setCheckedReservation] = useState<ReservationItem | null>(null);
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Produtos e consumos
  const [products, setProducts] = useState<{ id: string; name: string; price: number; currency?: string }[]>([]);
  const [charges, setCharges] = useState<any[]>([]);
  const [chargeForm, setChargeForm] = useState<ChargeFormState>(() => createChargeForm());
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentProvider, setPaymentProvider] = useState<string>('caixa');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('approved');

  // Walk-in (balcão)
  const [walkInHasAccount, setWalkInHasAccount] = useState<boolean>(false);
  const [walkInForm, setWalkInForm] = useState<any>({
    email: '',
    name: '',
    phone: '',
    room_type_id: '',
    room_id: '',
    check_out: '',
    guests: '1',
    total: '',
    notes: '',
  });
  const [walkInChargeForm, setWalkInChargeForm] = useState<ChargeFormState>(() => createChargeForm());
  const [walkInChargesDraft, setWalkInChargesDraft] = useState<ChargeDraft[]>([]);
  const [walkInPaymentForm, setWalkInPaymentForm] = useState<WalkInPaymentFormState>(() => createWalkInPaymentForm());
  const [walkInPaymentsDraft, setWalkInPaymentsDraft] = useState<PaymentDraft[]>([]);

  const load = useCallback(async () => {
    if (!hotelId) return;
    setLoading(true);
    try {
      const [reservationsResponse, roomsResponse, typesResponse, productsResponse] = await Promise.all([
        functionsApi.getReservations(hotelId),
        functionsApi.getRooms({ hotel_id: hotelId }),
        functionsApi.getRoomTypes(hotelId),
        functionsApi.getProducts({ hotel_id: hotelId }),
      ]);
      const reservationRows = Array.isArray(reservationsResponse?.data) ? reservationsResponse.data : [];
      const roomRows = Array.isArray(roomsResponse?.data) ? roomsResponse.data : [];
      const typeRows = Array.isArray(typesResponse?.data) ? typesResponse.data : [];
      const productRows = Array.isArray(productsResponse?.data) ? productsResponse.data : [];

      const roomMap = new Map<string, any>();
      roomRows.forEach((r: any) => roomMap.set(r.id, r));
      const typeMap = new Map<string, any>();
      typeRows.forEach((t: any) => typeMap.set(t.id, t));

      const normalizedReservations = reservationRows.map((r: any) => {
        const room = r.room_id ? roomMap.get(r.room_id) : null;
        const room_type_id = room ? (room.room_type_id || null) : (r.room_type_id || null);
        const room_type_name = room_type_id ? (typeMap.get(room_type_id)?.name || null) : null;
        return { ...normalizeReservation(r), room_type_id, room_type_name } as ReservationItem;
      });

      setReservations(normalizedReservations);
      setPage(1);
      setRooms(roomRows.map((rr: any) => ({ id: rr.id, label: String(rr.room_number ?? rr.number ?? ''), room_type_id: rr.room_type_id ?? null })) as RoomOption[]);
      setRoomTypes(typeRows.map((t: any) => ({ id: t.id, name: t.name ?? 'Sem nome' })));
      setProducts(productRows.map((p: any) => ({ id: p.id, name: p.name ?? '', price: Number(p.price ?? 0), currency: p.currency || 'BRL' })));
    } catch (error) {
      toast({
        title: 'Erro ao carregar reservas',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [hotelId, toast]);

  useEffect(() => {
    setForm(createEmptyForm(hotelId));
    if (hotelId) {
      load();
    }
  }, [hotelId, load]);

  useEffect(() => {
    setPage((prev) => {
      const maxPage = Math.max(1, Math.ceil(reservations.length / ITEMS_PER_PAGE));
      return prev > maxPage ? maxPage : prev;
    });
  }, [reservations.length]);

  useEffect(() => {
    if (innerTab !== 'checkin') {
      setCheckedReservation(null);
      setCharges([]);
      setChargeForm(createChargeForm());
      setPaymentAmount('');
    }
    // reset pagination whenever switching tab
    setPage(1);
  }, [innerTab]);

  const visibleReservations = useMemo(() => {
    // Definitions:
    // - Current & Future (reservas): reservations that end today or later and have status pending/confirmed/paid
    // - Vencidas (expired): past reservations that were NOT confirmed/paid (check_out < today && status not confirmed/paid)
    // - Antigas (old): past reservations that were confirmed or paid (check_out < today && status in [confirmed, paid])
    if (innerTab === 'reservas') {
      return reservations.filter((r) => r.check_out >= todayStr && ['pending', 'confirmed', 'paid'].includes(r.status));
    }
    if (innerTab === 'vencidas') {
      return reservations.filter((r) => r.check_out < todayStr && !['confirmed', 'paid'].includes(r.status));
    }
    if (innerTab === 'antigas') {
      return reservations.filter((r) => r.check_out < todayStr && ['confirmed', 'paid'].includes(r.status));
    }
    // default: show all
    return reservations.slice();
  }, [reservations, innerTab, todayStr]);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(visibleReservations.length / ITEMS_PER_PAGE)), [visibleReservations.length]);

  const paginatedReservations = useMemo(() => {
    const start = (page - 1) * ITEMS_PER_PAGE;
    return visibleReservations.slice(start, start + ITEMS_PER_PAGE);
  }, [visibleReservations, page]);

  const [payments, setPayments] = useState<any[]>([]);
  const paymentsApprovedTotal = useMemo(() => payments.filter((p: any) => p.status === 'approved').reduce((acc: number, p: any) => acc + Number(p.amount || 0), 0), [payments]);

  const pageStart = visibleReservations.length === 0 ? 0 : (page - 1) * ITEMS_PER_PAGE + 1;
  const pageEnd = Math.min(page * ITEMS_PER_PAGE, visibleReservations.length);
  const outstandingAmount = useMemo(() => {
    const base = checkedReservation?.total_amount || 0;
    return Math.max(0, base - paymentsApprovedTotal);
  }, [checkedReservation?.total_amount, paymentsApprovedTotal]);

  const walkInChargesTotal = useMemo(
    () => walkInChargesDraft.reduce((acc, item) => acc + item.unit_price * item.quantity, 0),
    [walkInChargesDraft],
  );

  const walkInPaymentsTotal = useMemo(
    () => walkInPaymentsDraft.reduce((acc, item) => acc + item.amount, 0),
    [walkInPaymentsDraft],
  );

  const handleInputChange = <K extends keyof ReservationForm>(field: K, value: ReservationForm[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleCreate = async () => {
    const name = form.customer_name.trim();
    const email = form.customer_email.trim();
    if (!name || !email || !form.check_in || !form.check_out) {
      toast({
        title: 'Campos obrigatórios',
        description: 'Informe nome, e-mail, check-in e check-out.',
        variant: 'destructive',
      });
      return;
    }

    const payload: any = {
      hotel_id: hotelId,
      customer_name: name,
      customer_email: email,
      customer_phone: form.customer_phone.trim() || null,
      check_in: form.check_in,
      check_out: form.check_out,
      guests: Number(form.guests) || 1,
      total: form.total.trim() ? Number(form.total) : 0,
      status: form.status,
      room_type_id: (form as any).room_type_id || null,
      room_id: form.room_id || null,
      notes: form.notes.trim() || null,
    };

    if (Number.isNaN(payload.total)) {
      toast({ title: 'Valor inválido', description: 'Informe um total numérico.', variant: 'destructive' });
      return;
    }

    setLoading(true);
    try {
      await functionsApi.createReservationFn(payload);
      toast({ title: 'Reserva criada' });
      setForm(createEmptyForm(hotelId));
      await load();
    } catch (error) {
      toast({
        title: 'Erro ao criar reserva',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const pgErrorToMsg = (msg: string | undefined) => {
    const m = (msg || '').toLowerCase();
    if (m.includes('outside_checkin_window')) return 'Fora da janela de check-in (somente no dia do check-in ou após).';
    if (m.includes('outside_checkout_window')) return 'Fora da janela de check-out (somente no dia do check-out ou após).';
    if (m.includes('cannot transition from cancelled')) return 'Não é possível alterar reservas canceladas.';
    if (m.includes('cannot leave paid state')) return 'Não é possível sair do estado pago.';
    if (m.includes('must be checked in first')) return 'É necessário realizar o check-in antes.';
    if (m.includes('room_id required for check-in')) return 'Defina um quarto para realizar o check-in.';
    return msg || 'Operação inválida';
  };

  const handleStatusChange = async (id: string, status: ReservationStatus) => {
    setLoading(true);
    try {
      const res = await functionsApi.updateReservationFn({ id, status });
      if (!res || res.ok === false) {
        toast({ title: 'Falha ao atualizar status', description: pgErrorToMsg((res && res.error) || undefined), variant: 'destructive' });
        await load();
        return;
      }
      setReservations((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
      toast({ title: 'Status atualizado' });
    } catch (error) {
      toast({
        title: 'Erro ao atualizar status',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRoomChange = async (id: string, roomId: string | null) => {
    setLoading(true);
    try {
      const res = await functionsApi.updateReservationFn({ id, room_id: roomId });
      if (!res || res.ok === false) {
        toast({ title: 'Falha ao atribuir quarto', description: pgErrorToMsg((res && res.error) || undefined), variant: 'destructive' });
        await load();
        return;
      }
      setReservations((prev) => prev.map((item) => (item.id === id ? { ...item, room_id: roomId } : item)));
      toast({ title: 'Quarto atribuído' });
    } catch (error) {
      toast({
        title: 'Erro ao atribuir quarto',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAnticipateCheckin = async (reservation: ReservationItem) => {
    if (!reservation.room_id) { toast({ title: 'Selecione um quarto', variant: 'destructive' }); return; }
    setLoading(true);
    try {
      const res1 = await functionsApi.updateReservationFn({ id: reservation.id, check_in: todayStr, room_id: reservation.room_id });
      if (!res1 || res1.ok === false) { toast({ title: 'Falha ao antecipar', description: pgErrorToMsg((res1 && res1.error) || undefined), variant: 'destructive' }); await load(); return; }
      const res2 = await functionsApi.doCheckin(reservation.id, reservation.room_id);
      if (!res2 || res2.ok === false) { toast({ title: 'Falha no check-in', description: pgErrorToMsg((res2 && res2.error) || undefined), variant: 'destructive' }); await load(); return; }
      toast({ title: 'Check-in antecipado' });
      await load();
    } catch (e: any) { toast({ title: 'Erro', description: e?.message ?? String(e), variant: 'destructive' }); } finally { setLoading(false); }
  };

  const handleCheckin = async (reservation: ReservationItem) => {
    if (!reservation.room_id) {
      toast({
        title: 'Atribua um quarto',
        description: 'Defina um quarto antes de realizar o check-in.',
        variant: 'destructive',
      });
      return;
    }
    setLoading(true);
    try {
      const res = await functionsApi.doCheckin(reservation.id, reservation.room_id);
      if (!res || res.ok === false) {
        toast({ title: 'Falha no check-in', description: pgErrorToMsg((res && res.error) || undefined), variant: 'destructive' });
        await load();
        return;
      }
      toast({ title: 'Check-in realizado' });
      await load();
    } catch (error) {
      toast({
        title: 'Erro no check-in',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCheckout = async (reservation: ReservationItem) => {
    setLoading(true);
    try {
      const res = await functionsApi.doCheckout(reservation.id, reservation.room_id ?? undefined);
      if (!res || res.ok === false) {
        toast({ title: 'Falha no check-out', description: pgErrorToMsg((res && res.error) || undefined), variant: 'destructive' });
        await load();
        return;
      }
      toast({ title: 'Check-out realizado' });
      await load();
    } catch (error) {
      toast({
        title: 'Erro no check-out',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAnticipateCheckout = async (reservation: ReservationItem) => {
    setLoading(true);
    try {
      const res1 = await functionsApi.updateReservationFn({ id: reservation.id, check_out: todayStr });
      if (!res1 || res1.ok === false) { toast({ title: 'Falha ao antecipar', description: pgErrorToMsg((res1 && res1.error) || undefined), variant: 'destructive' }); await load(); return; }
      const res2 = await functionsApi.doCheckout(reservation.id, reservation.room_id ?? undefined);
      if (!res2 || res2.ok === false) { toast({ title: 'Falha no check-out', description: pgErrorToMsg((res2 && res2.error) || undefined), variant: 'destructive' }); await load(); return; }
      toast({ title: 'Check-out antecipado' });
      await load();
    } catch (e: any) {
      toast({ title: 'Erro', description: e?.message ?? String(e), variant: 'destructive' });
    } finally { setLoading(false); }
  };

  // carregar consumos, pagamentos e total quando seleciona reserva
  useEffect(() => {
    const fetchData = async () => {
      if (!checkedReservation?.id) { setCharges([]); setPayments([]); return; }
      try {
        const [resCharges, resPayments] = await Promise.all([
          functionsApi.getCharges(checkedReservation.id),
          functionsApi.getPayments({ reservation_id: checkedReservation.id }),
        ]);
        setCharges(Array.isArray(resCharges?.data) ? resCharges.data : []);
        setPayments(Array.isArray(resPayments?.data) ? resPayments.data : []);
        const total = reservations.find(r => r.id === checkedReservation.id)?.total_amount ?? 0;
        setPaymentAmount(String(total));
      } catch {
        setCharges([]);
        setPayments([]);
      }
    };
    fetchData();
  }, [checkedReservation?.id, reservations]);

  const handleAddCharge = async () => {
    if (!checkedReservation?.id) { toast({ title: 'Selecione uma reserva', variant: 'destructive' }); return; }
    const product = products.find(p => p.id === chargeForm.product_id) || null;
    const unit = chargeForm.unit_price.trim() ? parseFloat(chargeForm.unit_price) : (product?.price ?? 0);
    const qty = parseInt(chargeForm.quantity || '1', 10) || 1;
    if (!product && !chargeForm.description.trim()) { toast({ title: 'Informe produto ou descrição', variant: 'destructive' }); return; }
    setLoading(true);
    try {
      const payload: any = {
        reservation_id: checkedReservation.id,
        product_id: product ? product.id : null,
        description: product ? product.name : chargeForm.description.trim(),
        unit_price: unit,
        quantity: qty,
        currency: (product?.currency || chargeForm.currency || 'BRL'),
      };
      const res = await functionsApi.addCharge(payload);
      if (res?.ok) {
        toast({ title: 'Consumo adicionado' });
        await load();
        const res2 = await functionsApi.getCharges(checkedReservation.id);
        setCharges(Array.isArray(res2?.data) ? res2.data : []);
        setChargeForm(createChargeForm());
      }
    } catch (e: any) {
      toast({ title: 'Falha ao adicionar consumo', description: String(e?.message || e), variant: 'destructive' });
    } finally { setLoading(false); }
  };

  const handleRemoveCharge = async (chargeId: string) => {
    if (!chargeId) return;
    if (!checkedReservation?.id) { toast({ title: 'Erro', description: 'Nenhuma reserva selecionada', variant: 'destructive' }); return; }

    const proceed = confirm('Confirma a exclusão deste consumo?');
    if (!proceed) return;

    setLoading(true);
    const removed = charges.find((c: any) => c.id === chargeId);

    try {
      const res = await functionsApi.deleteCharge(chargeId);
      if (!res || res.ok === false) {
        toast({ title: 'Falha ao excluir consumo', description: String((res && (res.error || res.message)) || 'Erro'), variant: 'destructive' });
        return;
      }

      toast({ title: 'Consumo excluído com sucesso' });
      await load();
      if (checkedReservation?.id) {
        try {
          const res2 = await functionsApi.getCharges(checkedReservation.id);
          setCharges(Array.isArray(res2?.data) ? res2.data : []);
        } catch (e) {
          console.error('Erro ao recarregar charges:', e);
        }
      }
    } catch (e: any) {
      toast({ title: 'Erro ao excluir consumo', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePayment = async () => {
    if (!checkedReservation?.id) { toast({ title: 'Selecione uma reserva', variant: 'destructive' }); return; }
    const amount = parseFloat(paymentAmount || '0');
    if (!(amount > 0)) { toast({ title: 'Valor inválido', variant: 'destructive' }); return; }
    setLoading(true);
    try {
      const payload: any = { hotel_id: hotelId, reservation_id: checkedReservation.id, amount, currency: 'BRL', provider: paymentProvider, status: paymentStatus };
      const res = await functionsApi.createPayment(payload);
      if (res?.ok) toast({ title: 'Pagamento registrado' });
    } catch (e: any) {
      toast({ title: 'Falha ao registrar pagamento', description: String(e?.message || e), variant: 'destructive' });
    } finally { setLoading(false); }
  };

  const handleAddWalkInChargeDraft = () => {
    const product = products.find((p) => p.id === walkInChargeForm.product_id) || null;
    const description = product ? product.name : walkInChargeForm.description.trim();
    if (!description) { toast({ title: 'Informe produto ou descrição', variant: 'destructive' }); return; }
    const unit = walkInChargeForm.unit_price.trim() ? parseFloat(walkInChargeForm.unit_price) : product?.price ?? 0;
    if (!Number.isFinite(unit) || unit < 0) { toast({ title: 'Valor inválido', description: 'Defina um valor unitário válido.', variant: 'destructive' }); return; }
    const qty = parseInt(walkInChargeForm.quantity || '1', 10) || 1;
    setWalkInChargesDraft((prev) => [
      ...prev,
      {
        id: generateLocalId(),
        product_id: product ? product.id : null,
        description,
        quantity: qty,
        unit_price: unit,
        currency: product?.currency || walkInChargeForm.currency || 'BRL',
      },
    ]);
    setWalkInChargeForm(createChargeForm());
  };

  const handleRemoveWalkInChargeDraft = (id: string) => {
    setWalkInChargesDraft((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddWalkInPaymentDraft = () => {
    const amount = parseFloat(walkInPaymentForm.amount || '0');
    if (!(amount > 0)) { toast({ title: 'Valor inválido', variant: 'destructive' }); return; }
    setWalkInPaymentsDraft((prev) => [
      ...prev,
      {
        id: generateLocalId(),
        amount,
        currency: walkInPaymentForm.currency || 'BRL',
        provider: walkInPaymentForm.provider || 'caixa',
        status: walkInPaymentForm.status,
      },
    ]);
    setWalkInPaymentForm(createWalkInPaymentForm());
  };

  const handleRemoveWalkInPaymentDraft = (id: string) => {
    setWalkInPaymentsDraft((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSyncWalkInTotal = () => {
    setWalkInForm((prev: any) => ({
      ...prev,
      total: walkInChargesTotal > 0 ? walkInChargesTotal.toFixed(2) : '',
    }));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reservas</CardTitle>
        <p className="text-sm text-muted-foreground">Liste, crie e gerencie reservas; faça check-in e check-out.</p>
      </CardHeader>
      <CardContent>
        <Tabs value={innerTab} onValueChange={setInnerTab}>
          <TabsList>
            <TabsTrigger value="reservas">Reservas (Atuais)</TabsTrigger>
            <TabsTrigger value="vencidas">Vencidas</TabsTrigger>
            <TabsTrigger value="antigas">Antigas</TabsTrigger>
            <TabsTrigger value="checkin">Check-in</TabsTrigger>
            <TabsTrigger value="checkout">Check-out</TabsTrigger>
            <TabsTrigger value="balcao">Balcão</TabsTrigger>
          </TabsList>

          {/* Reservations / Current */}
          <TabsContent value="reservas">
            <div className="grid gap-4 mb-6 md:grid-cols-3">
              <div>
                <Label>Nome do Cliente</Label>
                <Input value={form.customer_name} onChange={(event) => handleInputChange('customer_name', event.target.value)} />
              </div>
              <div>
                <Label>E-mail do Cliente</Label>
                <Input type="email" value={form.customer_email} onChange={(event) => handleInputChange('customer_email', event.target.value)} />
              </div>
              <div>
                <Label>Telefone</Label>
                <Input value={form.customer_phone} onChange={(event) => handleInputChange('customer_phone', event.target.value)} />
              </div>
              <div>
                <Label>Check-in</Label>
                <Input type="date" value={form.check_in} onChange={(event) => handleInputChange('check_in', event.target.value)} />
              </div>
              <div>
                <Label>Check-out</Label>
                <Input type="date" value={form.check_out} onChange={(event) => handleInputChange('check_out', event.target.value)} />
              </div>
              <div>
                <Label>Hóspedes</Label>
                <Input type="number" min="1" value={form.guests} onChange={(event) => handleInputChange('guests', event.target.value)} />
              </div>
              <div>
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(value) => handleInputChange('status', value as ReservationStatus)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((status) => (
                      <SelectItem key={status.value} value={status.value}>
                        {status.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Tipo de Quarto</Label>
                <Select value={(form as any).room_type_id || ''} onValueChange={(value) => handleInputChange('room_type_id' as any, value === '__none' ? '' : value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">Sem tipo</SelectItem>
                    {roomTypes.map(rt => <SelectItem key={rt.id} value={rt.id}>{rt.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Quarto</Label>
                <Select value={form.room_id} onValueChange={(value) => handleInputChange('room_id', value === '__none' ? '' : value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um quarto" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">Sem quarto</SelectItem>
                    {rooms.filter(r => !(form as any).room_type_id || r.room_type_id === (form as any).room_type_id).map((room) => (
                      <SelectItem key={room.id} value={room.id}>
                        {room.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Total (R$)</Label>
                <Input type="number" min="0" step="0.01" value={form.total} onChange={(event) => handleInputChange('total', event.target.value)} />
              </div>
              <div className="md:col-span-3">
                <Label>Observações</Label>
                <Textarea value={form.notes} onChange={(event) => handleInputChange('notes', event.target.value)} rows={3} />
              </div>
            </div>
            <div className="flex gap-2 mb-6">
              <Button onClick={handleCreate} disabled={loading}>Criar Reserva</Button>
              <Button variant="outline" onClick={load} disabled={loading}>Atualizar</Button>
            </div>

            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left">
                    <th>Código</th>
                    <th>Cliente</th>
                    <th>Período</th>
                    <th>Hóspedes</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Tipo de Quarto</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedReservations.map((reservation) => (
                    <tr key={reservation.id} className="border-t align-top">
                      <td className="py-2 whitespace-nowrap">{reservation.reservation_code}</td>
                      <td className="whitespace-nowrap">
                        <div className="font-medium">{reservation.customer.name || '—'}</div>
                        <div className="text-xs text-muted-foreground">{reservation.customer.email || 'Sem e-mail'}</div>
                      </td>
                      <td className="whitespace-nowrap">{reservation.check_in} → {reservation.check_out}</td>
                      <td>{reservation.guests}</td>
                      <td>{formatCurrency(reservation.total_amount, reservation.currency)}</td>
                      <td className="w-[160px]">
                        <Select
                          value={reservation.status}
                          onValueChange={(value) => handleStatusChange(reservation.id, value as ReservationStatus)}
                          disabled={loading || reservation.status === 'cancelled' || reservation.status === 'paid'}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUS_OPTIONS.map((status) => (
                              <SelectItem key={status.value} value={status.value}>
                                {status.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="w-[160px]">
                        {reservation.room_type_name || '-'}
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" onClick={() => handleCheckin(reservation)} disabled={loading || !reservation.room_id || reservation.status !== 'pending' || (reservation.check_in > todayStr)}>
                            Check-in
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleCheckout(reservation)} disabled={loading || reservation.status !== 'confirmed' || (reservation.check_out > todayStr)}>
                            Check-out
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between mt-3">
              <div className="text-xs text-muted-foreground">Mostrando {pageStart}–{pageEnd} de {visibleReservations.length}</div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage(1)} disabled={page <= 1}>«</Button>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>Anterior</Button>
                <div className="text-xs">Página {page} de {totalPages}</div>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Próxima</Button>
                <Button variant="outline" size="sm" onClick={() => setPage(totalPages)} disabled={page >= totalPages}>»</Button>
              </div>
            </div>
          </TabsContent>

          {/* Vencidas */}
          <TabsContent value="vencidas">
            <div className="mb-4 text-sm text-muted-foreground">Reservas passadas que não foram confirmadas/pagas.</div>
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left">
                    <th>Código</th>
                    <th>Cliente</th>
                    <th>Período</th>
                    <th>Status</th>
                    <th>Total</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedReservations.map(r => (
                    <tr key={r.id} className="border-t align-top">
                      <td className="py-2 whitespace-nowrap">{r.reservation_code}</td>
                      <td>
                        <div className="font-medium">{r.customer.name || '—'}</div>
                        <div className="text-xs text-muted-foreground">{r.customer.email || 'Sem e-mail'}</div>
                      </td>
                      <td className="whitespace-nowrap">{r.check_in} → {r.check_out}</td>
                      <td className="capitalize">{r.status}</td>
                      <td>{formatCurrency(r.total_amount, r.currency)}</td>
                      <td className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => handleStatusChange(r.id, 'cancelled')} disabled={loading}>Cancelar</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between mt-3">
              <div className="text-xs text-muted-foreground">Mostrando {pageStart}–{pageEnd} de {visibleReservations.length}</div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage(1)} disabled={page <= 1}>«</Button>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>Anterior</Button>
                <div className="text-xs">Página {page} de {totalPages}</div>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Próxima</Button>
                <Button variant="outline" size="sm" onClick={() => setPage(totalPages)} disabled={page >= totalPages}>»</Button>
              </div>
            </div>
          </TabsContent>

          {/* Antigas */}
          <TabsContent value="antigas">
            <div className="mb-4 text-sm text-muted-foreground">Reservas antigas (confirmadas e/ou pagas).</div>
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left">
                    <th>Código</th>
                    <th>Cliente</th>
                    <th>Período</th>
                    <th>Status</th>
                    <th>Total</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedReservations.map(r => (
                    <tr key={r.id} className="border-t align-top">
                      <td className="py-2 whitespace-nowrap">{r.reservation_code}</td>
                      <td>
                        <div className="font-medium">{r.customer.name || '—'}</div>
                        <div className="text-xs text-muted-foreground">{r.customer.email || 'Sem e-mail'}</div>
                      </td>
                      <td className="whitespace-nowrap">{r.check_in} → {r.check_out}</td>
                      <td className="capitalize">{r.status}</td>
                      <td>{formatCurrency(r.total_amount, r.currency)}</td>
                      <td className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => { /* Placeholder for potential actions like issue receipt */ }} disabled>{'—'}</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between mt-3">
              <div className="text-xs text-muted-foreground">Mostrando {pageStart}–{pageEnd} de {visibleReservations.length}</div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage(1)} disabled={page <= 1}>«</Button>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>Anterior</Button>
                <div className="text-xs">Página {page} de {totalPages}</div>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Próxima</Button>
                <Button variant="outline" size="sm" onClick={() => setPage(totalPages)} disabled={page >= totalPages}>»</Button>
              </div>
            </div>
          </TabsContent>

          {/* Checkin, Checkout, Balcão remain unchanged */}
          <TabsContent value="checkin">
            {/* existing checkin content - unchanged, relies on full reservations list */}
            <div className="grid gap-4 mb-4 md:grid-cols-3">
              <div className="md:col-span-3">
                <div className="p-3 rounded-md bg-muted">
                  <div className="text-sm font-medium">Como funciona o Check-in</div>
                  <ul className="text-xs text-muted-foreground list-disc pl-5 mt-1">
                    <li>Selecione a reserva e um quarto.</li>
                    <li>Só habilita no dia do check-in (ou use “Antecipar check-in”).</li>
                    <li>Reservas canceladas/pagas não permitem check-in.</li>
                  </ul>
                </div>
              </div>
              <div className="md:col-span-3">
                <Label>Reserva</Label>
                <Select value={checkedReservation?.id ?? ''} onValueChange={(v) => setCheckedReservation(reservations.find(r => r.id === v) ?? null)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione uma reserva para check-in" />
                  </SelectTrigger>
                  <SelectContent>
                    {reservations
                      .filter(r => r.status === 'pending' && r.check_in >= todayStr)
                      .map(r => (
                        <SelectItem key={r.id} value={r.id}>{r.reservation_code} — {r.customer.name} ({r.check_in === todayStr ? 'hoje' : r.check_in})</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                {checkedReservation && (
                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <Badge variant={checkedReservation.check_in === todayStr ? 'default' : 'secondary'}>
                      {checkedReservation.check_in === todayStr ? 'Check-in hoje' : `Check-in em ${checkedReservation.check_in}`}
                    </Badge>
                    <Badge variant={checkedReservation.status === 'pending' ? 'outline' : 'secondary'}>
                      {checkedReservation.status}
                    </Badge>
                  </div>
                )}
              </div>

              <div>
                <Label>Tipo de Quarto</Label>
                <Select value={checkedReservation?.room_type_id ?? ''} onValueChange={(v) => {
                  if (!checkedReservation) return;
                  setCheckedReservation({ ...checkedReservation, room_type_id: v === '__none' ? null : v });
                }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">Sem tipo</SelectItem>
                    {roomTypes.map(rt => (<SelectItem key={rt.id} value={rt.id}>{rt.name}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Opções</Label>
                <div className="flex flex-col gap-2">
                  <label className="inline-flex items-center gap-2"><Checkbox checked={onlyAvailable} onCheckedChange={(v: any) => setOnlyAvailable(!!v)} />Mostrar apenas disponíveis</label>
                </div>
              </div>

              <div className="md:col-span-3">
                <Label>Quarto</Label>
                <Select value={checkedReservation?.room_id ?? ''} onValueChange={(v) => setCheckedReservation(prev => prev ? { ...prev, room_id: v === '__none' ? null : v } : prev)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione quarto para check-in" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">Sem quarto</SelectItem>
                    {rooms
                      .filter(r => !checkedReservation?.room_type_id || r.room_type_id === checkedReservation?.room_type_id)
                      .filter(r => {
                        if (!onlyAvailable) return true;
                        const overlapping = reservations.find(res => res.room_id === r.id && res.status !== 'cancelled' && res.id !== (checkedReservation?.id ?? ''));
                        return !overlapping;
                      })
                      .map(r => (<SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-3 flex gap-2">
                <Button disabled={!checkedReservation || !checkedReservation.room_id || checkedReservation.status !== 'pending' || (checkedReservation.check_in > todayStr)} onClick={async () => {
                  if (!checkedReservation) { toast({ title: 'Selecione uma reserva' }); return; }
                  if (!checkedReservation.room_id) { toast({ title: 'Selecione um quarto para check-in', variant: 'destructive' }); return; }
                  setLoading(true);
                  try {
                    const res = await functionsApi.doCheckin(checkedReservation.id, checkedReservation.room_id);
                    if (!res || res.ok === false) { toast({ title: 'Falha no check-in', description: pgErrorToMsg((res && res.error) || undefined), variant: 'destructive' }); await load(); return; }
                    toast({ title: 'Check-in realizado' });
                    setCheckedReservation(null);
                    await load();
                  } catch (e: any) { toast({ title: 'Erro', description: e?.message ?? String(e), variant: 'destructive' }); } finally { setLoading(false); }
                }}>Executar Check-in</Button>
                <Button variant="secondary" disabled={!checkedReservation || !checkedReservation.room_id || !(checkedReservation.check_in > todayStr) || checkedReservation.status !== 'pending'} onClick={() => handleAnticipateCheckin(checkedReservation!)}>Antecipar Check-in</Button>
                <Button variant="outline" onClick={() => setCheckedReservation(null)}>Limpar</Button>
              </div>

              <div className="md:col-span-3">
                <div className="text-sm font-medium mb-2">Check-ins de hoje</div>
                <div className="flex flex-wrap gap-2">
                  {reservations.filter(r => r.status === 'pending' && r.check_in === todayStr).map(r => (
                    <div key={r.id} className="px-2 py-1 border rounded text-xs flex items-center gap-2">
                      <span>{r.reservation_code} — {r.customer.name}</span>
                      <Button size="sm" variant="outline" disabled={!r.room_id} onClick={() => handleCheckin(r)}>Check-in</Button>
                    </div>
                  ))}
                  {reservations.filter(r => r.status === 'pending' && r.check_in === todayStr).length === 0 && (
                    <div className="text-xs text-muted-foreground">Nenhuma reserva para hoje.</div>
                  )}
                </div>
              </div>

              {checkedReservation && (
                <div className="md:col-span-3 border-t pt-4 space-y-3">
                  <div className="text-sm font-medium">Consumos e Pagamentos</div>
                  <div className="grid gap-3 md:grid-cols-5 items-end">
                    <div className="md:col-span-2">
                      <Label>Produto</Label>
                      <Select value={chargeForm.product_id} onValueChange={(v) => setChargeForm(p => ({ ...p, product_id: v }))}>
                        <SelectTrigger><SelectValue placeholder="Selecione um produto" /></SelectTrigger>
                        <SelectContent>
                          {products.map(p => (<SelectItem key={p.id} value={p.id}>{p.name} — R$ {p.price.toFixed(2)}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Qtd</Label>
                      <Input type="number" min="1" value={chargeForm.quantity} onChange={(e) => setChargeForm(p => ({ ...p, quantity: e.target.value }))} />
                    </div>
                    <div>
                      <Label>Preço (opcional)</Label>
                      <Input type="number" step="0.01" value={chargeForm.unit_price} onChange={(e) => setChargeForm(p => ({ ...p, unit_price: e.target.value }))} />
                    </div>
                    <div className="md:col-span-5 flex gap-2">
                      <Button onClick={handleAddCharge} disabled={loading}>Adicionar Consumo</Button>
                    </div>
                  </div>

                  <div className="text-xs text-muted-foreground">Consumos desta reserva</div>
                  <div className="space-y-1">
                    {charges.map((c: any) => (
                      <div key={c.id} className="text-sm flex items-center justify-between border rounded px-2 py-1 bg-card">
                        <div className="flex-1">
                          <span className="font-medium">{c.description}</span>
                          <span className="text-muted-foreground"> × {c.quantity}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="font-semibold">{formatCurrency(Number(c.total || (c.unit_price * c.quantity)), c.currency || 'BRL')}</div>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => handleRemoveCharge(c.id)}
                            disabled={loading}
                          >
                            Excluir
                          </Button>
                        </div>
                      </div>
                    ))}
                    {charges.length === 0 && <div className="text-sm text-muted-foreground py-2">Nenhum consumo adicionado.</div>}
                  </div>

                  <div className="grid gap-3 md:grid-cols-4 items-end">
                    <div>
                      <Label>Valor para pagamento</Label>
                      <Input type="number" step="0.01" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} />
                    </div>
                    <div>
                      <Label>Provedor</Label>
                      <Input value={paymentProvider} onChange={(e) => setPaymentProvider(e.target.value)} />
                    </div>
                    <div>
                      <Label>Status</Label>
                      <Select value={paymentStatus} onValueChange={(v) => setPaymentStatus(v as any)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="approved">approved</SelectItem>
                          <SelectItem value="pending">pending</SelectItem>
                          <SelectItem value="rejected">rejected</SelectItem>
                          <SelectItem value="refunded">refunded</SelectItem>
                          <SelectItem value="cancelled">cancelled</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="md:col-span-4 flex gap-2">
                      <Button onClick={handleCreatePayment} disabled={loading || !(parseFloat(paymentAmount || '0') > 0)}>Registrar Pagamento</Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="checkout">
            {/* checkout content unchanged */}
            <div className="grid gap-4 mb-4 md:grid-cols-3">
              <div className="md:col-span-3">
                <Label>Reserva</Label>
                <Select value={checkedReservation?.id ?? ''} onValueChange={(v) => setCheckedReservation(reservations.find(r => r.id === v) ?? null)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione reserva para check-out" />
                  </SelectTrigger>
                  <SelectContent>
                    {reservations
                      .filter(r => r.status === 'confirmed')
                      .map(r => (
                        <SelectItem key={r.id} value={r.id}>{r.reservation_code} — {r.customer.name} ({r.check_out})</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              {checkedReservation && (
                <div className="md:col-span-3 border rounded p-3 space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <Badge variant="secondary">Total da reserva: {formatCurrency(checkedReservation.total_amount, checkedReservation.currency)}</Badge>
                    <Badge variant="success">Pago (aprovado): {formatCurrency(paymentsApprovedTotal, checkedReservation.currency)}</Badge>
                    <Badge variant={outstandingAmount > 0 ? 'destructive' : 'success'}>Restante: {formatCurrency(outstandingAmount, checkedReservation.currency)}</Badge>
                    <Badge variant="outline">Saída: {checkedReservation.check_out}</Badge>
                    <Badge variant="outline">Cliente: {checkedReservation.customer.name || '—'}</Badge>
                  </div>

                  <div className="grid gap-3 md:grid-cols-5 items-end">
                    <div className="md:col-span-2">
                      <Label>Produto</Label>
                      <Select value={chargeForm.product_id} onValueChange={(v) => setChargeForm(p => ({ ...p, product_id: v }))}>
                        <SelectTrigger><SelectValue placeholder="Selecione um produto" /></SelectTrigger>
                        <SelectContent>
                          {products.map(p => (<SelectItem key={p.id} value={p.id}>{p.name} — R$ {p.price.toFixed(2)}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Qtd</Label>
                      <Input type="number" min="1" value={chargeForm.quantity} onChange={(e) => setChargeForm(p => ({ ...p, quantity: e.target.value }))} />
                    </div>
                    <div>
                      <Label>Preço (opcional)</Label>
                      <Input type="number" step="0.01" value={chargeForm.unit_price} onChange={(e) => setChargeForm(p => ({ ...p, unit_price: e.target.value }))} />
                    </div>
                    <div className="md:col-span-5 flex gap-2">
                      <Button onClick={handleAddCharge} disabled={loading}>Adicionar Consumo</Button>
                    </div>
                  </div>

                  <div className="text-xs text-muted-foreground">Consumos desta reserva</div>
                  <div className="space-y-1">
                    {charges.map((c: any) => (
                      <div key={c.id} className="text-sm flex items-center justify-between border rounded px-2 py-1 bg-card">
                        <div className="flex-1">
                          <span className="font-medium">{c.description}</span>
                          <span className="text-muted-foreground"> × {c.quantity}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="font-semibold">{formatCurrency(Number(c.total || (c.unit_price * c.quantity)), c.currency || 'BRL')}</div>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => handleRemoveCharge(c.id)}
                            disabled={loading}
                          >
                            Excluir
                          </Button>
                        </div>
                      </div>
                    ))}
                    {charges.length === 0 && <div className="text-sm text-muted-foreground py-2">Nenhum consumo adicionado.</div>}
                  </div>

                  <div className="grid gap-3 md:grid-cols-4 items-end">
                    <div>
                      <Label>Valor para pagamento</Label>
                      <Input type="number" step="0.01" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} />
                    </div>
                    <div>
                      <Label>Provedor</Label>
                      <Input value={paymentProvider} onChange={(e) => setPaymentProvider(e.target.value)} />
                    </div>
                    <div>
                      <Label>Status</Label>
                      <Select value={paymentStatus} onValueChange={(v) => setPaymentStatus(v as any)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="approved">approved</SelectItem>
                          <SelectItem value="pending">pending</SelectItem>
                          <SelectItem value="rejected">rejected</SelectItem>
                          <SelectItem value="refunded">refunded</SelectItem>
                          <SelectItem value="cancelled">cancelled</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="md:col-span-4 flex gap-2">
                      <Button onClick={handleCreatePayment} disabled={loading || !(parseFloat(paymentAmount || '0') > 0)}>Registrar Pagamento</Button>
                    </div>
                  </div>
                </div>
              )}

              <div className="md:col-span-3 flex gap-2">
                <Button disabled={!checkedReservation || checkedReservation.status !== 'confirmed' || (checkedReservation.check_out > todayStr)} onClick={async () => {
                  if (!checkedReservation) { toast({ title: 'Selecione uma reserva' }); return; }
                  setLoading(true);
                  try {
                    const res = await functionsApi.doCheckout(checkedReservation.id, checkedReservation.room_id ?? undefined);
                    if (!res || res.ok === false) { toast({ title: 'Falha no check-out', description: pgErrorToMsg((res && res.error) || undefined), variant: 'destructive' }); await load(); return; }
                    toast({ title: 'Check-out realizado' });
                    setCheckedReservation(null);
                    await load();
                  } catch (e: any) { toast({ title: 'Erro', description: e?.message ?? String(e), variant: 'destructive' }); } finally { setLoading(false); }
                }}>Executar Check-out</Button>
                <Button variant="secondary" disabled={!checkedReservation || checkedReservation.status !== 'confirmed' || !(checkedReservation.check_out > todayStr)} onClick={() => handleAnticipateCheckout(checkedReservation!)}>Antecipar Check-out</Button>
                <Button variant="outline" onClick={() => setCheckedReservation(null)}>Limpar</Button>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="balcao">
            {/* balcão content unchanged */}
            <div className="grid gap-4 mb-4 md:grid-cols-3">
              <div className="md:col-span-3 p-3 rounded-md bg-muted">
                <div className="text-sm font-medium">Check-in de balcão (sem reserva)</div>
                <ul className="text-xs text-muted-foreground list-disc pl-5 mt-1">
                  <li>Cria a reserva e faz o check-in na hora.</li>
                  <li>Preencha e-mail para localizar/cadastrar o cliente.</li>
                </ul>
              </div>

              <div className="md:col-span-3 flex items-center gap-2">
                <Switch checked={walkInHasAccount} onCheckedChange={(v: any) => setWalkInHasAccount(!!v)} />
                <span className="text-sm">Cliente já tem cadastro</span>
              </div>

              <div>
                <Label>E-mail</Label>
                <Input value={walkInForm.email} onChange={(e) => setWalkInForm((p: any) => ({ ...p, email: e.target.value }))} placeholder="email@cliente.com" />
              </div>
              {!walkInHasAccount && (
                <>
                  <div>
                    <Label>Nome</Label>
                    <Input value={walkInForm.name} onChange={(e) => setWalkInForm((p: any) => ({ ...p, name: e.target.value }))} />
                  </div>
                  <div>
                    <Label>Telefone</Label>
                    <Input value={walkInForm.phone} onChange={(e) => setWalkInForm((p: any) => ({ ...p, phone: e.target.value }))} />
                  </div>
                </>
              )}

              <div>
                <Label>Tipo de Quarto</Label>
                <Select value={walkInForm.room_type_id} onValueChange={(v) => setWalkInForm((p: any) => ({ ...p, room_type_id: v === '__none' ? '' : v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">Sem tipo</SelectItem>
                    {roomTypes.map(rt => <SelectItem key={rt.id} value={rt.id}>{rt.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Quarto</Label>
                <Select value={walkInForm.room_id} onValueChange={(v) => setWalkInForm((p: any) => ({ ...p, room_id: v === '__none' ? '' : v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um quarto" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">Sem quarto</SelectItem>
                    {rooms.filter((r: any) => !walkInForm.room_type_id || r.room_type_id === walkInForm.room_type_id).map((room) => (
                      <SelectItem key={room.id} value={room.id}>{room.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Entrada</Label>
                <Input type="date" value={todayStr} disabled />
              </div>
              <div>
                <Label>Saída</Label>
                <Input type="date" value={walkInForm.check_out} onChange={(e) => setWalkInForm((p: any) => ({ ...p, check_out: e.target.value }))} />
              </div>
              <div>
                <Label>Hóspedes</Label>
                <Input type="number" min="1" value={walkInForm.guests} onChange={(e) => setWalkInForm((p: any) => ({ ...p, guests: e.target.value }))} />
              </div>
              <div>
                <Label>Total (R$)</Label>
                <Input type="number" min="0" step="0.01" value={walkInForm.total} onChange={(e) => setWalkInForm((p: any) => ({ ...p, total: e.target.value }))} />
              </div>
              <div className="md:col-span-3">
                <Label>Observações</Label>
                <Textarea value={walkInForm.notes} onChange={(e) => setWalkInForm((p: any) => ({ ...p, notes: e.target.value }))} rows={3} />
              </div>

              <div className="md:col-span-3 flex gap-2">
                <Button onClick={async () => {
                  const email = String(walkInForm.email || '').trim();
                  if (!email) { toast({ title: 'Informe o e-mail do cliente', variant: 'destructive' }); return; }
                  if (!walkInForm.room_id) { toast({ title: 'Selecione um quarto', variant: 'destructive' }); return; }
                  if (!walkInForm.check_out) { toast({ title: 'Informe a data de saída', variant: 'destructive' }); return; }
                  setLoading(true);
                  try {
                    const payload: any = {
                      hotel_id: hotelId,
                      customer_email: email,
                      customer_name: walkInHasAccount ? null : (walkInForm.name || null),
                      customer_phone: walkInHasAccount ? null : (walkInForm.phone || null),
                      check_in: todayStr,
                      check_out: walkInForm.check_out,
                      guests: Number(walkInForm.guests) || 1,
                      total: walkInForm.total ? Number(walkInForm.total) : 0,
                      status: 'pending',
                      room_id: walkInForm.room_id || null,
                      notes: walkInForm.notes || null,
                    };
                    const res1 = await functionsApi.createReservationFn(payload);
                    if (!res1 || res1.ok === false) { toast({ title: 'Falha ao criar reserva', description: pgErrorToMsg((res1 && res1.error) || undefined), variant: 'destructive' }); return; }
                    const created = Array.isArray(res1.data) ? res1.data[0] : (res1.data || res1);
                    const rid = created?.id || created?.data?.id || null;
                    if (!rid) { toast({ title: 'Erro', description: 'Reserva não retornou ID.', variant: 'destructive' }); return; }
                    const res2 = await functionsApi.doCheckin(rid, walkInForm.room_id);
                    if (!res2 || res2.ok === false) { toast({ title: 'Falha no check-in', description: pgErrorToMsg((res2 && res2.error) || undefined), variant: 'destructive' }); return; }
                    toast({ title: 'Check-in realizado (balcão)' });
                    setWalkInForm({ email: '', name: '', phone: '', room_type_id: '', room_id: '', check_out: '', guests: '1', total: '', notes: '' });
                    await load();
                  } catch (e: any) { toast({ title: 'Erro', description: e?.message ?? String(e), variant: 'destructive' }); } finally { setLoading(false); }
                }}>Criar e fazer Check-in</Button>
              </div>
            </div>
          </TabsContent>

        </Tabs>
      </CardContent>
    </Card>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { getPayments, createPayment, updatePayment, deletePayment } from '@/lib/functionsApi';

export type Payment = {
  id: string;
  created_at: string;
  hotel_id: string;
  reservation_id: string;
  amount: number;
  currency: string;
  provider: string;
  provider_payment_id: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'refunded' | 'cancelled';
};

const STATUS = ['pending','approved','rejected','refunded','cancelled'] as const;

export default function PaymentsPanel({ hotelId }: { hotelId: string }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Payment[]>([]);
  const [status, setStatus] = useState<string>('__all');
  const [reservationId, setReservationId] = useState('');

  // form
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('BRL');
  const [provider, setProvider] = useState('manual');
  const [createReservationId, setCreateReservationId] = useState('');
  const [createStatus, setCreateStatus] = useState<'pending'|'approved'|'rejected'|'refunded'|'cancelled'>('approved');

  const canCreate = useMemo(() => !!hotelId && !!createReservationId && Number(amount) > 0, [hotelId, createReservationId, amount]);

  const load = async () => {
    if (!hotelId) return;
    setLoading(true);
    try {
      const data = await getPayments({ hotel_id: hotelId, reservation_id: reservationId || undefined, status: status && status !== '__all' ? status : undefined });
      setRows(Array.isArray(data?.data) ? data.data : []);
    } catch (e:any) {
      toast({ title: 'Erro ao carregar pagamentos', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotelId]);

  const handleCreate = async () => {
    try {
      const payload = {
        hotel_id: hotelId,
        reservation_id: createReservationId,
        amount: Number(amount),
        currency,
        provider,
        status: createStatus,
      };
      const res = await createPayment(payload);
      if (res?.ok) toast({ title: 'Pagamento criado' });
      setAmount(''); setCreateReservationId(''); setCreateStatus('approved');
      await load();
    } catch (e:any) {
      toast({ title: 'Falha ao criar', description: String(e?.message || e), variant: 'destructive' });
    }
  };

  const markApproved = async (id: string) => {
    try {
      await updatePayment({ id, status: 'approved' });
      await load();
    } catch (e:any) {
      toast({ title: 'Falha ao aprovar', description: String(e?.message || e), variant: 'destructive' });
    }
  };

  const remove = async (id: string) => {
    if (!confirm('Excluir pagamento?')) return;
    try {
      await deletePayment(id);
      await load();
    } catch (e:any) {
      toast({ title: 'Falha ao excluir', description: String(e?.message || e), variant: 'destructive' });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pagamentos</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
          <div>
            <Label>Reserva</Label>
            <Input placeholder="reservation_id (opcional)" value={reservationId} onChange={(e) => setReservationId(e.target.value)} />
          </div>
          <div>
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all">Todos</SelectItem>
                {STATUS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="md:col-span-2" />
          <div className="flex gap-2">
            <Button onClick={load} disabled={loading}>{loading ? 'Carregando...' : 'Atualizar'}</Button>
          </div>
        </div>

        <div className="border-t pt-4">
          <div className="font-medium mb-2">Novo pagamento</div>
          <div className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
            <div className="md:col-span-2">
              <Label>Reserva</Label>
              <Input value={createReservationId} onChange={(e) => setCreateReservationId(e.target.value)} placeholder="reservation_id" />
            </div>
            <div>
              <Label>Valor</Label>
              <Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
            </div>
            <div>
              <Label>Moeda</Label>
              <Input value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} placeholder="BRL" />
            </div>
            <div>
              <Label>Provedor</Label>
              <Input value={provider} onChange={(e) => setProvider(e.target.value)} placeholder="manual/mercadopago" />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={createStatus} onValueChange={(v) => setCreateStatus(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-6 flex gap-2">
              <Button onClick={handleCreate} disabled={!canCreate}>Criar</Button>
            </div>
          </div>
        </div>

        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th>Data</th>
                <th>Reserva</th>
                <th>Valor</th>
                <th>Moeda</th>
                <th>Provedor</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="py-2">{format(new Date(p.created_at), 'dd/MM/yyyy HH:mm')}</td>
                  <td>{p.reservation_id}</td>
                  <td>R$ {p.amount.toFixed(2)}</td>
                  <td>{p.currency}</td>
                  <td>{p.provider}</td>
                  <td className="capitalize">{p.status}</td>
                  <td className="text-right">
                    <Button variant="secondary" onClick={() => markApproved(p.id)} disabled={p.status === 'approved'}>Aprovar</Button>
                    <Button variant="link" onClick={() => remove(p.id)}>Excluir</Button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={7} className="py-4 text-muted-foreground">Sem pagamentos.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

type Notif = {
  id: string;
  created_at: string;
  hotel_id: string;
  provider: string;
  template: string;
  to_email: string | null;
  status: 'queued' | 'sent' | 'failed' | string;
  reservation_id?: string | null;
  payload: any;
};

const STATUSES = ['queued','sent','failed'] as const;

const PAGE_SIZE = 10;
const PAGE_WINDOW = 5;

export default function NotificationsManager({ hotelId }: { hotelId: string }) {
  const { toast } = useToast();
  const [items, setItems] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(false);
  const [limit, setLimit] = useState(500);

  // Filters
  const [provider, setProvider] = useState<string>('all');
  const [status, setStatus] = useState<string>('all');
  const [template, setTemplate] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [reservation, setReservation] = useState<string>('');
  const [from, setFrom] = useState<string>(''); // ISO string
  const [to, setTo] = useState<string>('');     // ISO string

  // Selection
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const visibleItems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return items.slice(start, start + PAGE_SIZE);
  }, [items, page]);
  const displayStart = totalItems === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const displayEnd = Math.min(page * PAGE_SIZE, totalItems);
  const paginationRange = useMemo(() => {
    if (totalPages <= PAGE_WINDOW) {
      return Array.from({ length: totalPages }, (_, index) => index + 1);
    }
    const halfWindow = Math.floor(PAGE_WINDOW / 2);
    let start = Math.max(1, page - halfWindow);
    let end = start + PAGE_WINDOW - 1;
    if (end > totalPages) {
      end = totalPages;
      start = end - PAGE_WINDOW + 1;
    }
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }, [page, totalPages]);
  const showStartEllipsis = paginationRange.length > 0 && paginationRange[0] > 1;
  const showEndEllipsis = paginationRange.length > 0 && paginationRange[paginationRange.length - 1] < totalPages;
  const allSelected = visibleItems.length > 0 && visibleItems.every((item) => selected.has(item.id));

  const buildBaseQuery = () => {
    let q:any = (supabase as any).from('notifications').select('*').eq('hotel_id', hotelId);
    if (provider !== 'all' && provider) q = q.eq('provider', provider);
    if (status !== 'all' && status) q = q.eq('status', status);
    if (template.trim()) q = q.eq('template', template.trim());
    if (email.trim()) q = q.ilike('to_email', `%${email.trim()}%`);
    if (reservation.trim()) q = q.eq('reservation_id', reservation.trim());
    if (from) q = q.gte('created_at', new Date(from).toISOString());
    if (to) q = q.lte('created_at', new Date(to).toISOString());
    q = q.order('created_at', { ascending: false }).limit(limit);
    return q;
  };

  const load = async () => {
    if (!hotelId) return;
    setLoading(true);
    try {
      const { data, error } = await buildBaseQuery();
      if (error) throw error;
      setItems((data || []) as Notif[]);
      setPage(1);
      setSelected(new Set());
    } catch (e:any) {
      toast({ title: 'Erro ao carregar', description: e.message || String(e), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (hotelId) load(); }, [hotelId]);

  useEffect(() => {
    setPage((current) => (current > totalPages ? totalPages : current));
  }, [totalPages]);

  const toggleOne = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };
  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        visibleItems.forEach((item) => next.delete(item.id));
      } else {
        visibleItems.forEach((item) => next.add(item.id));
      }
      return next;
    });
  };

  const remove = async (id?: string) => {
    const ids = id ? [id] : Array.from(selected);
    if (ids.length === 0) return;
    if (!confirm(`Excluir ${ids.length} notificação(ões)?`)) return;
    setLoading(true);
    try {
      const { error } = await (supabase as any).from('notifications').delete().in('id', ids);
      if (error) throw error;
      toast({ title: 'Excluídas', description: `${ids.length} removida(s).` });
      await load();
    } catch (e:any) {
      toast({ title: 'Erro ao excluir', description: e.message || String(e), variant: 'destructive' });
    } finally { setLoading(false); }
  };

  const retry = async (id?: string) => {
    const ids = id ? [id] : Array.from(selected);
    if (ids.length === 0) return;
    setLoading(true);
    try {
      const { error } = await (supabase as any).from('notifications').update({ status: 'queued' }).in('id', ids);
      if (error) throw error;
      toast({ title: 'Reenfileiradas', description: `${ids.length} marcada(s) como queued.` });
      await load();
    } catch (e:any) {
      toast({ title: 'Erro ao reenfileirar', description: e.message || String(e), variant: 'destructive' });
    } finally { setLoading(false); }
  };

  const clearAllForHotel = async () => {
    if (!hotelId) return;
    if (!confirm('Excluir TODAS as notificações deste hotel? Esta ação não pode ser desfeita.')) return;
    setLoading(true);
    try {
      const { error } = await (supabase as any).from('notifications').delete().eq('hotel_id', hotelId);
      if (error) throw error;
      toast({ title: 'Limpeza concluída', description: 'Todas as notificações foram removidas.' });
      await load();
    } catch (e:any) {
      toast({ title: 'Erro ao limpar', description: e.message || String(e), variant: 'destructive' });
    } finally { setLoading(false); }
  };

  const deleteFiltered = async () => {
    if (!confirm('Excluir todas as notificações do filtro atual?')) return;
    setLoading(true);
    try {
      // Reaplica filtros em um delete query
      let q:any = (supabase as any).from('notifications').delete().eq('hotel_id', hotelId);
      if (provider !== 'all' && provider) q = q.eq('provider', provider);
      if (status !== 'all' && status) q = q.eq('status', status);
      if (template.trim()) q = q.eq('template', template.trim());
      if (email.trim()) q = q.ilike('to_email', `%${email.trim()}%`);
      if (reservation.trim()) q = q.eq('reservation_id', reservation.trim());
      if (from) q = q.gte('created_at', new Date(from).toISOString());
      if (to) q = q.lte('created_at', new Date(to).toISOString());
      const { error } = await q;
      if (error) throw error;
      toast({ title: 'Exclusão concluída', description: 'Notificações do filtro removidas.' });
      await load();
    } catch (e:any) {
      toast({ title: 'Erro ao excluir filtradas', description: e.message || String(e), variant: 'destructive' });
    } finally { setLoading(false); }
  };

  const exportCsv = () => {
    const rows = items.map(i => ({
      id: i.id,
      created_at: i.created_at,
      provider: i.provider,
      template: i.template,
      to_email: i.to_email || '',
      status: i.status,
      reservation_id: i.reservation_id || ''
    }));
    const header = Object.keys(rows[0] || { id:'', created_at:'', provider:'', template:'', to_email:'', status:'', reservation_id:'' });
    const csv = [header.join(','), ...rows.map(r => header.map(h => String((r as any)[h]).replace(/"/g,'""')).map(v => (/[,"\n]/.test(v)?`"${v}"`:v)).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `notifications_${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const filteredCountLabel = useMemo(() => `${items.length} registro(s)`, [items.length]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notificações</CardTitle>
        <p className="text-sm text-muted-foreground">Filtre, exporte, reenvie e limpe notificações.</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
          <div>
            <Label>Provider</Label>
            <Select value={provider} onValueChange={setProvider}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Todos" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="resend">resend</SelectItem>
                <SelectItem value="mercadopago">mercadopago</SelectItem>
                <SelectItem value="imagekit">imagekit</SelectItem>
                <SelectItem value="supabase">supabase</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Todos" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {STATUSES.map(s => (<SelectItem key={s} value={s}>{s}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Template</Label>
            <Input value={template} onChange={(e) => setTemplate(e.target.value)} placeholder="ex: notify-reservation" />
          </div>
          <div>
            <Label>E-mail</Label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contato@..." />
          </div>
          <div>
            <Label>Reserva</Label>
            <Input value={reservation} onChange={(e) => setReservation(e.target.value)} placeholder="reservation_id" />
          </div>
          <div>
            <Label>Limite</Label>
            <Input type="number" min={10} max={2000} value={limit} onChange={(e) => setLimit(Number(e.target.value) || 500)} />
          </div>
          <div>
            <Label>De</Label>
            <Input type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <Label>Até</Label>
            <Input type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={load} disabled={loading}>Aplicar filtros</Button>
          <Button variant="outline" onClick={() => { setProvider('all'); setStatus('all'); setTemplate(''); setEmail(''); setReservation(''); setFrom(''); setTo(''); }} disabled={loading}>Limpar filtros</Button>
          <div className="ml-auto flex items-center gap-2">
            <Badge variant="secondary">{filteredCountLabel}</Badge>
            <Button variant="outline" onClick={exportCsv}>Exportar CSV</Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
          <span className="text-sm">Selecionar tudo</span>
          <Badge variant="outline">{selected.size} selecionadas</Badge>
          <Button size="sm" variant="secondary" onClick={() => retry()} disabled={selected.size===0 || loading}>Reenviar selecionadas</Button>
          <Button size="sm" variant="destructive" onClick={() => remove()} disabled={selected.size===0 || loading}>Excluir selecionadas</Button>
          <Button size="sm" variant="outline" onClick={deleteFiltered} disabled={items.length===0 || loading}>Excluir filtradas</Button>
          <Button size="sm" variant="outline" onClick={clearAllForHotel} disabled={loading}>Limpar tudo (hotel)</Button>
        </div>

        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th className="w-8"></th>
                <th>Data</th>
                <th>Provider</th>
                <th>Template</th>
                <th>Destinatário</th>
                <th>Status</th>
                <th>Reserva</th>
                <th className="text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.map((n) => (
                <tr key={n.id} className="border-t align-top">
                  <td className="py-2"><Checkbox checked={selected.has(n.id)} onCheckedChange={() => toggleOne(n.id)} /></td>
                  <td className="py-2 whitespace-nowrap">{new Date(n.created_at).toLocaleString()}</td>
                  <td className="py-2">{n.provider}</td>
                  <td className="py-2">{n.template}</td>
                  <td className="py-2">{n.to_email || '-'}</td>
                  <td className="py-2">
                    <Badge variant={n.status === 'sent' ? 'success' : n.status === 'failed' ? 'destructive' : 'secondary'} className="capitalize">{n.status}</Badge>
                  </td>
                  <td className="py-2">{n.reservation_id || '-'}</td>
                  <td className="py-2 text-right whitespace-nowrap">
                    <Button size="sm" variant="ghost" onClick={() => retry(n.id)}>Reenviar</Button>
                    <Button size="sm" variant="link" onClick={() => remove(n.id)}>Excluir</Button>
                  </td>
                </tr>
              ))}
              {visibleItems.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-muted-foreground">Nenhuma notificação encontrada.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {totalItems === 0
              ? 'Nenhuma notificação encontrada.'
              : `Mostrando ${displayStart}-${displayEnd} de ${totalItems} notificações.`}
          </p>

          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page === 1}
                className="flex items-center gap-1"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Anterior</span>
                <span className="sm:hidden">Voltar</span>
              </Button>

              {showStartEllipsis && (
                <span className="px-1 text-sm text-muted-foreground">…</span>
              )}

              {paginationRange.map((pageNumber) => (
                <Button
                  key={pageNumber}
                  variant={pageNumber === page ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setPage(pageNumber)}
                >
                  {pageNumber}
                </Button>
              ))}

              {showEndEllipsis && (
                <span className="px-1 text-sm text-muted-foreground">…</span>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page === totalPages}
                className="flex items-center gap-1"
              >
                <span className="hidden sm:inline">Próxima</span>
                <span className="sm:hidden">Avançar</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

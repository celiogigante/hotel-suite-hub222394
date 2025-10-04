import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import functionsApi, { type Review, type ReviewStatus } from '@/lib/functionsApi';
import { useToast } from '@/hooks/use-toast';
import { Star } from 'lucide-react';

const STATUS_OPTIONS: { value: ReviewStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'pending', label: 'Pendentes' },
  { value: 'approved', label: 'Aprovados' },
  { value: 'rejected', label: 'Rejeitados' },
];
const PAGE_SIZE = 10;

export default function ReviewsPanel({ hotelId }: { hotelId: string }) {
  const { toast } = useToast();
  const [items, setItems] = useState<Review[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<ReviewStatus | 'all'>('all');
  const [onlyFeatured, setOnlyFeatured] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const load = async () => {
    if (!hotelId) return;
    setLoading(true);
    try {
      const params: any = { hotel_id: hotelId };
      if (status !== 'all') params.status = status;
      if (onlyFeatured) params.is_featured = true;
      const res = await functionsApi.getReviews(params);

      // handle structured error result from fetchJson fallback
      if (!res) {
        toast({ title: 'Erro de rede', description: 'Não foi possível conectar às Functions. Tentando fallback.', variant: 'destructive' });
        setItems([]);
        return;
      }
      if ((res as any).ok === false) {
        toast({ title: 'Erro', description: (res as any).error || 'Não foi possível carregar avaliações.', variant: 'destructive' });
        setItems([]);
        return;
      }

      const rows = Array.isArray((res as any)?.data) ? ((res as any).data as Review[]) : Array.isArray(res) ? (res as Review[]) : [];
      setItems(rows);
    } catch (e: any) {
      toast({ title: 'Erro ao carregar avaliações', description: e.message || String(e), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (!hotelId) return; setPage(1); load(); }, [hotelId]);
  useEffect(() => {
    if (!hotelId) return;
    setPage(1);
    load();
  }, [hotelId, status, onlyFeatured]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(r =>
      String(r.user_id || '').toLowerCase().includes(q) ||
      String(r.comment || '').toLowerCase().includes(q)
    );
  }, [items, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const paginated = filtered.slice(startIndex, startIndex + PAGE_SIZE);
  const showingFrom = filtered.length === 0 ? 0 : startIndex + 1;
  const showingTo = filtered.length === 0 ? 0 : Math.min(startIndex + PAGE_SIZE, filtered.length);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const changeStatus = async (id: string, next: ReviewStatus) => {
    setLoading(true);
    try {
      const res = await functionsApi.updateReview({ id, status: next });
      const row = res?.data as Review | undefined;
      setItems(prev => prev.map(it => it.id === id ? (row || { ...it, status: next }) : it));
      toast({ title: 'Atualizado', description: `Status alterado para ${next}.` });
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message || String(e), variant: 'destructive' });
    } finally { setLoading(false); }
  };

  const toggleFeatured = async (id: string, value: boolean) => {
    setLoading(true);
    try {
      const res = await functionsApi.updateReview({ id, is_featured: value });
      const row = res?.data as Review | undefined;
      setItems(prev => prev.map(it => it.id === id ? (row || { ...it, is_featured: value }) : it));
      toast({ title: value ? 'Marcada como destaque' : 'Removida de destaques' });
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message || String(e), variant: 'destructive' });
    } finally { setLoading(false); }
  };

  const remove = async (id: string) => {
    if (!confirm('Excluir avaliação?')) return;
    setLoading(true);
    try {
      await functionsApi.deleteReview(id);
      setItems(prev => prev.filter(i => i.id !== id));
      toast({ title: 'Avaliação excluída' });
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message || String(e), variant: 'destructive' });
    } finally { setLoading(false); }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Avaliações</CardTitle>
        <p className="text-sm text-muted-foreground">Aprove, destaque ou remova avaliações enviadas pelos hóspedes.</p>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col md:flex-row md:items-end gap-3 mb-4">
          <div className="w-full md:w-44">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => {
              setStatus(v as any);
              setPage(1);
            }}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>&nbsp;</Label>
            <div className="flex items-center gap-2">
              <Button
                variant={onlyFeatured ? 'default' : 'outline'}
                onClick={() => {
                  setOnlyFeatured(v => !v);
                  setPage(1);
                }}
              >
                {onlyFeatured ? 'Somente destaques' : 'Todos os tipos'}
              </Button>
              <Button variant="outline" onClick={load} disabled={loading}>Atualizar</Button>
            </div>
          </div>
          <div className="md:ml-auto w-full md:w-72">
            <Label>Buscar</Label>
            <Input
              placeholder="Usuário ou texto"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th>Data</th>
                <th>Avaliação</th>
                <th>Comentário</th>
                <th>Status</th>
                <th>Destaque</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {paginated.map(r => (
                <tr key={r.id} className="border-t align-top">
                  <td className="py-2 whitespace-nowrap text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString('pt-BR')}</td>
                  <td className="py-2">
                    <div className="flex items-center gap-1 text-yellow-400">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={i < (r.rating || 0) ? 'w-4 h-4 fill-yellow-400 text-yellow-400' : 'w-4 h-4'} />
                      ))}
                    </div>
                    <div className="text-[10px] text-muted-foreground">user: {r.user_id?.slice(0,8)}…</div>
                  </td>
                  <td className="py-2 max-w-md">
                    <div className="whitespace-pre-wrap break-words">{r.comment || '—'}</div>
                  </td>
                  <td className="py-2">
                    <Badge variant={r.status === 'approved' ? 'success' : r.status === 'rejected' ? 'destructive' : 'secondary'} className="capitalize">{r.status}</Badge>
                  </td>
                  <td className="py-2">{r.is_featured ? <Badge variant="outline">Destaque</Badge> : '—'}</td>
                  <td className="py-2 text-right whitespace-nowrap">
                    {r.status !== 'approved' && (
                      <Button size="sm" variant="ghost" onClick={() => changeStatus(r.id, 'approved')}>Aprovar</Button>
                    )}
                    {r.status !== 'rejected' && (
                      <Button size="sm" variant="ghost" onClick={() => changeStatus(r.id, 'rejected')}>Rejeitar</Button>
                    )}
                    {r.status !== 'pending' && (
                      <Button size="sm" variant="ghost" onClick={() => changeStatus(r.id, 'pending')}>Pendente</Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => toggleFeatured(r.id, !r.is_featured)}>{r.is_featured ? 'Remover destaque' : 'Destacar'}</Button>
                    <Button size="sm" variant="link" onClick={() => remove(r.id)}>Excluir</Button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-muted-foreground">Nenhuma avaliação encontrada.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > 0 && (
          <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="text-sm text-muted-foreground">
              Mostrando {showingFrom}-{showingTo} de {filtered.length} avaliações
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage(1)} disabled={currentPage === 1}>
                Primeira
              </Button>
              <Button variant="outline" size="sm" onClick={() => setPage(currentPage - 1)} disabled={currentPage === 1}>
                Anterior
              </Button>
              <div className="text-sm text-muted-foreground">
                Página {currentPage} de {totalPages}
              </div>
              <Button variant="outline" size="sm" onClick={() => setPage(currentPage + 1)} disabled={currentPage === totalPages}>
                Próxima
              </Button>
              <Button variant="outline" size="sm" onClick={() => setPage(totalPages)} disabled={currentPage === totalPages}>
                Última
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

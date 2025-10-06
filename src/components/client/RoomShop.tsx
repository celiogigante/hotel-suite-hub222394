import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import functionsApi from '@/lib/functionsApi';

export default function RoomShop({ hotelId, emailHint, allowBrowseWithoutCheckin = false }: { hotelId: string; emailHint?: string; allowBrowseWithoutCheckin?: boolean }) {
  const { toast } = useToast();
  const [userEmail, setUserEmail] = useState<string>('');
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [activeReservation, setActiveReservation] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState<string>('__all');
  const [qtyById, setQtyById] = useState<Record<string, number>>({});
  const [charges, setCharges] = useState<any[]>([]);

  const todayStr = useMemo(() => new Date().toISOString().slice(0,10), []);
  const hasActiveReservation = !!activeReservation;

  useEffect(() => {
    const apply = (val: string) => setUserEmail(val);
    const fromLocal = () => {
      try { const s = localStorage.getItem('shop_email') || localStorage.getItem('room_shop_email'); return s || ''; } catch { return ''; }
    };
    const hinted = (emailHint || '').trim();
    if (hinted) { apply(hinted); return; }
    const local = fromLocal();
    if (local) { apply(local); return; }
    supabase.auth.getUser().then(({ data }) => apply(data.user?.email || local || ''));
  }, [emailHint]);

  useEffect(() => {
    let active = true;
    const loadCustomerAndReservation = async () => {
      if (!hotelId || !userEmail) return;
      setLoading(true);
      try {
        const { data: cust } = await (supabase as any)
          .from('customers')
          .select('id')
          .eq('hotel_id', hotelId)
          .eq('email', userEmail)
          .maybeSingle();
        const cId = cust?.id || null;
        if (active) setCustomerId(cId);
        if (!cId) { if (active) setActiveReservation(null); return; }
        const { data: res } = await (supabase as any)
          .from('reservations')
          .select('*')
          .eq('hotel_id', hotelId)
          .eq('customer_id', cId)
          .in('status', ['confirmed','paid'])
          .lte('check_in', todayStr)
          .gte('check_out', todayStr)
          .order('created_at', { ascending: false })
          .limit(1);
        const r = Array.isArray(res) && res.length > 0 ? res[0] : null;
        if (active) setActiveReservation(r);
        if (r?.id) {
          try {
            const resCharges = await functionsApi.getCharges(r.id);
            setCharges(Array.isArray(resCharges?.data) ? resCharges.data : []);
          } catch { setCharges([]); }
        } else {
          setCharges([]);
        }
      } catch (e:any) {
        if (active) {
          setCustomerId(null);
          setActiveReservation(null);
          setCharges([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadCustomerAndReservation();
    return () => { active = false; };
  }, [hotelId, userEmail, todayStr]);

  const loadProducts = async (cat?: string) => {
    try {
      const r = await functionsApi.getProducts({ hotel_id: hotelId, category: cat && cat !== '__all' ? cat : undefined });
      const items = Array.isArray(r?.data) ? r!.data as any[] : [];
      setProducts(items);
      const cats = Array.from(new Set(items.map((p:any) => (p.category || '').trim()).filter(Boolean)));
      setCategories(cats);
    } catch { setProducts([]); }
  };

  useEffect(() => { if (hotelId) loadProducts(category); }, [hotelId, category]);

  const addToCart = async (p: any) => {
    if (!activeReservation?.id) { toast({ title: 'Indisponível', description: 'A lojinha abre após o check-in.', variant: 'destructive' }); return; }
    const q = Math.max(1, qtyById[p.id] || 1);
    setLoading(true);
    try {
      const payload = {
        reservation_id: activeReservation.id,
        product_id: p.id,
        description: p.name,
        unit_price: Number(p.price || 0),
        quantity: q,
        currency: p.currency || 'BRL',
      };
      const res = await functionsApi.addCharge(payload);
      if (res?.ok) {
        toast({ title: 'Adicionado ao quarto', description: `${q}× ${p.name}` });
        const resCharges = await functionsApi.getCharges(activeReservation.id);
        setCharges(Array.isArray(resCharges?.data) ? resCharges.data : []);
        setQtyById((prev) => ({ ...prev, [p.id]: 1 }));
      } else {
        toast({ title: 'Falha ao adicionar', variant: 'destructive' });
      }
    } catch (e:any) {
      toast({ title: 'Erro', description: e?.message || 'Tente novamente', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const totalCharges = useMemo(() => (charges || []).reduce((acc, c:any) => acc + Number(c.total || (c.unit_price * c.quantity) || 0), 0), [charges]);

  const canBrowse = hasActiveReservation || allowBrowseWithoutCheckin;
  const canOrder = hasActiveReservation;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lojinha do Quarto</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {!canBrowse ? (
          <div className="text-sm text-muted-foreground">
            A lojinha fica disponível após o check-in. Assim que sua estadia começar, você poderá pedir itens aqui e eles serão cobrados no seu quarto.
          </div>
        ) : (
          <>
            {!canOrder && (
              <div className="text-sm text-muted-foreground">
                Você pode explorar os itens disponíveis. Assim que o check-in for realizado, os pedidos serão liberados pelo QR code do quarto.
              </div>
            )}

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <Label>Categoria</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="w-[220px]"><SelectValue placeholder="Todas" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all">Todas</SelectItem>
                    {categories.map((c) => (<SelectItem key={c} value={c}>{c}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              <Button variant="outline" onClick={() => loadProducts(category)} disabled={loading}>Atualizar</Button>
              {canOrder && (
                <div className="ml-auto flex items-center gap-2 text-sm">
                  <Badge variant="secondary">Consumos nesta estadia: R$ {totalCharges.toFixed(2)}</Badge>
                  <Badge variant="outline">Saída: {activeReservation?.check_out}</Badge>
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p:any) => (
                <div key={p.id} className="border rounded-lg overflow-hidden bg-card">
                  {p.image_url && (
                    <img src={p.image_url} alt={p.name} className="w-full h-40 object-cover" loading="lazy" />
                  )}
                  <div className="p-4 space-y-2">
                    <div className="font-semibold">{p.name}</div>
                    <div className="text-sm text-muted-foreground">R$ {Number(p.price || 0).toFixed(2)}</div>
                    <div className="flex items-end gap-2">
                      <div className="w-24">
                        <Label>Qtd</Label>
                        <Input type="number" min={1} value={qtyById[p.id] || 1} onChange={(e) => setQtyById(prev => ({ ...prev, [p.id]: Math.max(1, parseInt(e.target.value || '1', 10) || 1) }))} />
                      </div>
                      <Button className="ml-auto" onClick={() => addToCart(p)} disabled={!canOrder || loading}>{canOrder ? 'Adicionar' : 'Indisponível'}</Button>
                    </div>
                  </div>
                </div>
              ))}
              {products.length === 0 && (
                <div className="text-sm text-muted-foreground">Nenhum item disponível no momento.</div>
              )}
            </div>

            {canOrder && (
              <div>
                <div className="text-sm font-medium mb-2">Meus consumos</div>
                <div className="space-y-1">
                  {(charges || []).map((c:any) => (
                    <div key={c.id} className="text-sm flex items-center justify-between border rounded px-2 py-1">
                      <div>{c.description} × {c.quantity}</div>
                      <div>R$ {Number(c.total || (c.unit_price * c.quantity)).toFixed(2)}</div>
                    </div>
                  ))}
                  {(charges || []).length === 0 && (
                    <div className="text-sm text-muted-foreground">Sem consumos ainda.</div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

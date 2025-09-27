import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import AdminRoute from '@/components/auth/AdminRoute';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';

 type Row = {
  id?: string;
  name: string;
  price: number;
  image_url: string;
  description: string;
  size: string | null;
  guests: number | null;
  amenities: string[];
  features: string[];
  published: boolean;
  sort_order: number | null;
};

const emptyRow = (): Row => ({
  name: '',
  price: 0,
  image_url: '',
  description: '',
  size: '',
  guests: null,
  amenities: [],
  features: [],
  published: true,
  sort_order: null,
});

const RoomsAdminInner = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await (supabase as any)
      .from('home_room_cards')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) {
      toast({ title: 'Erro ao carregar', description: error.message, variant: 'destructive' });
    }
    setRows((data || []).map((r: any) => ({
      id: r.id,
      name: r.name || '',
      price: r.price ?? 0,
      image_url: r.image_url || '',
      description: r.description || '',
      size: r.size || '',
      guests: r.guests ?? null,
      amenities: Array.isArray(r.amenities) ? r.amenities : [],
      features: Array.isArray(r.features) ? r.features : [],
      published: !!r.published,
      sort_order: r.sort_order ?? null,
    })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const startNew = () => { setEditing(emptyRow()); setOpen(true); };
  const startEdit = (r: Row) => { setEditing({ ...r }); setOpen(true); };

  const save = async () => {
    if (!editing) return;
    const payload: any = { ...editing };
    if (!payload.name) { toast({ title: 'Nome é obrigatório', variant: 'destructive' }); return; }
    if (!payload.image_url) { toast({ title: 'Imagem é obrigatória', variant: 'destructive' }); return; }
    try {
      const { error } = await (supabase as any)
        .from('home_room_cards')
        .upsert({
          id: payload.id,
          name: payload.name,
          price: payload.price,
          image_url: payload.image_url,
          description: payload.description,
          size: payload.size || null,
          guests: payload.guests,
          amenities: payload.amenities,
          features: payload.features,
          published: payload.published,
          sort_order: payload.sort_order,
        }, { onConflict: 'id' });
      if (error) throw error;
      toast({ title: 'Salvo com sucesso' });
      setOpen(false);
      setEditing(null);
      await load();
    } catch (e: any) {
      toast({ title: 'Falha ao salvar', description: e.message, variant: 'destructive' });
    }
  };

  const remove = async (id?: string) => {
    if (!id) return;
    if (!confirm('Excluir este card?')) return;
    const { error } = await (supabase as any)
      .from('home_room_cards')
      .delete()
      .eq('id', id);
    if (error) {
      toast({ title: 'Falha ao excluir', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Excluído' });
      await load();
    }
  };

  const bump = async (id?: string, delta: number = -1) => {
    if (!id) return;
    const current = rows.find(r => r.id === id);
    if (!current) return;
    const order = (current.sort_order ?? 0) + delta;
    const { error } = await (supabase as any)
      .from('home_room_cards')
      .update({ sort_order: order })
      .eq('id', id);
    if (error) {
      toast({ title: 'Falha ao reordenar', description: error.message, variant: 'destructive' });
    } else {
      await load();
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Editor de "Nossos Quartos"</h1>
        <Button onClick={startNew}>Novo Card</Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cards</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-muted-foreground">Carregando...</div>
          ) : (
            <div className="space-y-4">
              {rows.map((r, i) => (
                <div key={r.id ?? i} className="flex items-center gap-4 p-3 border rounded-lg">
                  <img src={r.image_url} alt={r.name} className="w-24 h-16 object-cover rounded" />
                  <div className="flex-1">
                    <div className="font-medium">{r.name}</div>
                    <div className="text-sm text-muted-foreground truncate">{r.description}</div>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge>R$ {r.price}</Badge>
                      {r.size ? <Badge variant="secondary">{r.size}</Badge> : null}
                      {r.published ? <Badge className="bg-green-600 text-white">Publicado</Badge> : <Badge variant="destructive">Rascunho</Badge>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" onClick={() => bump(r.id, -1)}>Subir</Button>
                    <Button variant="outline" onClick={() => bump(r.id, 1)}>Descer</Button>
                    <Button variant="outline" onClick={() => startEdit(r)}>Editar</Button>
                    <Button variant="destructive" onClick={() => remove(r.id)}>Excluir</Button>
                  </div>
                </div>
              ))}
              {rows.length === 0 && (
                <div className="text-muted-foreground">Nenhum card cadastrado ainda.</div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? 'Editar Card' : 'Novo Card'}</DialogTitle>
          </DialogHeader>

          {editing && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-2">
              <div className="space-y-2">
                <Label>Nome</Label>
                <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Preço (R$)</Label>
                <Input type="number" value={editing.price} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>URL da Imagem</Label>
                <Input value={editing.image_url} onChange={(e) => setEditing({ ...editing, image_url: e.target.value })} placeholder="https://..." />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Descrição</Label>
                <Textarea value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} rows={3} />
              </div>
              <div className="space-y-2">
                <Label>Tamanho (ex.: 45m²)</Label>
                <Input value={editing.size || ''} onChange={(e) => setEditing({ ...editing, size: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Hóspedes</Label>
                <Input type="number" value={editing.guests ?? ''} onChange={(e) => setEditing({ ...editing, guests: e.target.value === '' ? null : Number(e.target.value) })} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Amenities (separadas por vírgula)</Label>
                <Input value={editing.amenities.join(', ')} onChange={(e) => setEditing({ ...editing, amenities: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Features (separadas por vírgula)</Label>
                <Input value={editing.features.join(', ')} onChange={(e) => setEditing({ ...editing, features: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} />
              </div>
              <div className="flex items-center gap-2 md:col-span-2">
                <Switch checked={editing.published} onCheckedChange={(v) => setEditing({ ...editing, published: v })} />
                <span>Publicado</span>
              </div>
              <div className="space-y-2">
                <Label>Ordenação</Label>
                <Input type="number" value={editing.sort_order ?? ''} onChange={(e) => setEditing({ ...editing, sort_order: e.target.value === '' ? null : Number(e.target.value) })} />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => { setOpen(false); setEditing(null); }}>Cancelar</Button>
            <Button onClick={save}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const RoomsAdmin = () => (
  <AdminRoute>
    <RoomsAdminInner />
  </AdminRoute>
);

export default RoomsAdmin;

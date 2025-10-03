import React, { useEffect, useState } from 'react';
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
import AmenityPicker from '@/components/forms/AmenityPicker';
import { getAmenityLabel } from '@/lib/amenities';
import { useToast } from '@/hooks/use-toast';
import { defaultIntegrations } from '@/config/integrations';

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

  // Gallery / upload states
  const [gallery, setGallery] = useState<{ name: string; url: string; provider: string }[]>([]);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [files, setFiles] = useState<FileList | null>(null);
  const [uploading, setUploading] = useState(false);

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

  const fetchGallery = async () => {
    try {
      const listEndpoint = defaultIntegrations.imagekit.listEndpoint;
      const resp = await fetch(`${listEndpoint}?folder=/gallery&limit=100`);
      const json = await resp.json();
      if (resp.ok) {
        const items = (json.items || []).map((it: any) => ({ name: it.name, url: it.url, provider: 'imagekit' }));
        setGallery(items);
      } else {
        toast({ title: 'Erro ao listar galeria', description: json.error || 'Erro desconhecido', variant: 'destructive' });
      }
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    }
  };

  const uploadToImageKit = async () => {
    if (!files || files.length === 0) { toast({ title: 'Selecione arquivos', variant: 'destructive' }); return; }
    setUploading(true);
    try {
      const authResp = await fetch(defaultIntegrations.imagekit.authEndpoint);
      if (!authResp.ok) throw new Error('Falha na autenticação ImageKit');
      const { signature, token, expire } = await authResp.json();

      for (const file of Array.from(files)) {
        const fileName = `${Date.now()}-${file.name}`;
        const form = new FormData();
        form.append('file', file);
        form.append('fileName', fileName);
        form.append('publicKey', defaultIntegrations.imagekit.publicKey);
        form.append('signature', signature);
        form.append('expire', String(expire));
        form.append('token', token);
        form.append('folder', '/gallery');

        const uploadResp = await fetch('https://upload.imagekit.io/api/v1/files/upload', { method: 'POST', body: form });
        if (!uploadResp.ok) {
          const txt = await uploadResp.text();
          throw new Error(`Upload falhou: ${txt}`);
        }
        const result = await uploadResp.json();
        // add to gallery and set as selected image for editing
        setGallery(prev => [{ name: result.name || fileName, url: result.url, provider: 'imagekit' }, ...prev]);
        if (editing) setEditing({ ...editing, image_url: result.url });
      }

      toast({ title: 'Upload concluído' });
      setFiles(null);
    } catch (err: any) {
      toast({ title: 'Erro no upload', description: err.message, variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!editing) return;
    const payload: any = { ...editing };
    if (!payload.name) { toast({ title: 'Nome é obrigatório', variant: 'destructive' }); return; }
    if (!payload.image_url) { toast({ title: 'Imagem é obrigatória', variant: 'destructive' }); return; }
    try {
      // Call edge function to perform privileged upsert
      const { SUPABASE_URL } = await import('@/integrations/supabase/client');
      const fnBase = SUPABASE_URL.replace('.supabase.co', '.functions.supabase.co');
      const endpoint = `${fnBase}/functions/v1/admin-room-upsert`;

      // Get current session token to authenticate the caller
      const { data: sessionData } = await (supabase as any).auth.getSession();
      const token = sessionData?.session?.access_token || '';

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : '',
        },
        body: JSON.stringify(payload),
      });

      const text = await resp.text();
      const json = (() => {
        try { return JSON.parse(text); } catch { return null; }
      })();

      if (!resp.ok) {
        const message = (json && (json.error || json.message)) || text || 'Erro desconhecido';
        throw new Error(message);
      }

      toast({ title: 'Salvo com sucesso' });
      setOpen(false);
      setEditing(null);
      await load();
    } catch (e: any) {
      toast({ title: 'Falha ao salvar', description: e.message, variant: 'destructive' });
    }
  };

  // Fallback: direct upsert using Supabase client (one-click apply)
  const saveDirect = async () => {
    if (!editing) return;
    const payload: any = { ...editing };
    if (!payload.name) { toast({ title: 'Nome é obrigatório', variant: 'destructive' }); return; }
    if (!payload.image_url) { toast({ title: 'Imagem é obrigatória', variant: 'destructive' }); return; }
    try {
      const { data, error } = await (supabase as any)
        .from('home_room_cards')
        .upsert(payload, { onConflict: 'id' });
      if (error) throw error;
      toast({ title: 'Salvo diretamente' });
      setOpen(false);
      setEditing(null);
      await load();
    } catch (err: any) {
      toast({ title: 'Falha ao salvar diretamente', description: err.message, variant: 'destructive' });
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
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto" aria-describedby="room-dialog-description">
          <DialogHeader>
            <DialogTitle>{editing?.id ? 'Editar Card' : 'Novo Card'}</DialogTitle>
            <div id="room-dialog-description" className="sr-only">
              Formulário para criar ou editar cards de quartos do hotel
            </div>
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
                <div className="flex gap-2">
                  <Input value={editing.image_url} onChange={(e) => setEditing({ ...editing, image_url: e.target.value })} placeholder="https://..." />
                  <Button variant="outline" onClick={async () => { await fetchGallery(); setGalleryOpen(true); }}>Escolher da Galeria</Button>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <Input type="file" multiple accept="image/*" onChange={(e) => setFiles(e.target.files)} />
                  <Button onClick={uploadToImageKit} disabled={uploading || !files}>{uploading ? 'Enviando...' : 'Upload'}</Button>
                </div>
                {editing.image_url && (
                  <img src={editing.image_url} alt="preview" className="mt-2 w-full h-40 object-cover rounded" />
                )}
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
                <Label>Comodidades</Label>
                <AmenityPicker
                  value={editing.amenities}
                  onChange={(next) => setEditing({ ...editing, amenities: next })}
                />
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
            <Button variant="secondary" onClick={saveDirect}>Aplicar (forçar)</Button>
            <Button onClick={save}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Gallery picker modal */}
      {galleryOpen && (
        <Dialog open={galleryOpen} onOpenChange={(v) => setGalleryOpen(v)}>
          <DialogContent className="sm:max-w-3xl max-h-[80vh] overflow-y-auto" aria-describedby="gallery-dialog-description">
            <DialogHeader>
              <DialogTitle>Escolher imagem da Galeria</DialogTitle>
              <div id="gallery-dialog-description" className="sr-only">
                Modal para selecionar imagens da galeria do ImageKit para usar nos quartos
              </div>
            </DialogHeader>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-2">
              {gallery.length === 0 ? (
                <div className="text-muted-foreground">Nenhuma imagem encontrada.</div>
              ) : (
                gallery.map((g, i) => (
                  <div key={i} className="cursor-pointer" onClick={() => { if (editing) setEditing({ ...editing, image_url: g.url }); setGalleryOpen(false); }}>
                    <img src={g.url} alt={g.name} className="w-full h-28 object-cover rounded" />
                    <div className="text-xs truncate mt-1">{g.name}</div>
                  </div>
                ))
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setGalleryOpen(false)}>Fechar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

const RoomsAdmin = () => (
  <AdminRoute>
    <RoomsAdminInner />
  </AdminRoute>
);

export default RoomsAdmin;

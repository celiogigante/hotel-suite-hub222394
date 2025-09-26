import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatCard } from '@/components/dashboard/StatCard';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

type GalleryItem = { name: string; url: string; provider: 'supabase' | 'imagekit' };

type ImageKitAuth = { signature: string; token: string; expire: number };

const Admin = () => {
  // Overview
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('user');
  const { toast } = useToast();

  // Reset password
  const [resetEmail, setResetEmail] = useState('');
  const [sendingReset, setSendingReset] = useState(false);

  // Gallery
  const [files, setFiles] = useState<FileList | null>(null);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [uploading, setUploading] = useState(false);

  // API Settings (dev only; use env vars in produção)
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnon, setSupabaseAnon] = useState('');
  const [resendKey, setResendKey] = useState('');
  const [mpPublic, setMpPublic] = useState('');
  const [mpAccess, setMpAccess] = useState('');
  const [imagekitPub, setImagekitPub] = useState('');
  const [imagekitPriv, setImagekitPriv] = useState('');
  const [imagekitUrlEndpoint, setImagekitUrlEndpoint] = useState('');
  const [imagekitAuthEndpoint, setImagekitAuthEndpoint] = useState('');

  useEffect(() => {
    // Load current user and role
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      const user = data.user;
      setEmail(user?.email || '');
      const isAdmin = !!user && (user.app_metadata as any)?.role === 'admin';
      setRole(isAdmin ? 'admin' : 'user');
      setResetEmail(user?.email || '');
    });

    // Load stored settings
    try {
      const raw = localStorage.getItem('admin_settings');
      if (raw) {
        const s = JSON.parse(raw);
        setSupabaseUrl(s.supabaseUrl || '');
        setSupabaseAnon(s.supabaseAnon || '');
        setResendKey(s.resendKey || '');
        setMpPublic(s.mpPublic || '');
        setMpAccess(s.mpAccess || '');
        setImagekitPub(s.imagekitPub || '');
        setImagekitPriv(s.imagekitPriv || '');
        setImagekitUrlEndpoint(s.imagekitUrlEndpoint || '');
        setImagekitAuthEndpoint(s.imagekitAuthEndpoint || '');
      }
    } catch {}

    // Initial gallery load
    refreshGallery();

    return () => {
      mounted = false;
    };
  }, []);

  const sessionStatus = useMemo(() => (email ? 'Ativa' : 'Indisponível'), [email]);

  const handleSendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingReset(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) throw error;
      toast({ title: 'E-mail enviado', description: 'Se existir conta, o e-mail de redefinição foi enviado.' });
    } catch (err: any) {
      toast({ title: 'Falha ao enviar', description: err.message, variant: 'destructive' });
    } finally {
      setSendingReset(false);
    }
  };

  const refreshGallery = async () => {
    const { data, error } = await supabase.storage.from('gallery').list('', { limit: 200, sortBy: { column: 'name', order: 'desc' } });
    let supa: GalleryItem[] = [];
    if (!error) {
      supa = (data ?? [])
        .filter((f) => f.name && !f.name.endsWith('/'))
        .map((f) => ({ name: f.name, url: supabase.storage.from('gallery').getPublicUrl(f.name).data.publicUrl, provider: 'supabase' }));
    }
    // ImageKit recent (client-side) for visibility in painel
    let ikRecent: GalleryItem[] = [];
    try {
      const recent = JSON.parse(localStorage.getItem('imagekit_recent') || '[]');
      if (Array.isArray(recent)) {
        ikRecent = recent.map((r: any) => ({ name: r.name, url: r.url, provider: 'imagekit' as const }));
      }
    } catch {}
    setGallery([...ikRecent, ...supa]);
  };

  const uploadToImageKit = async (files: FileList) => {
    if (!imagekitUrlEndpoint || !imagekitPub || !imagekitAuthEndpoint) {
      throw new Error('Configure IMAGEKIT_URL_ENDPOINT, IMAGEKIT_PUBLIC_KEY e IMAGEKIT_AUTH_ENDPOINT');
    }
    // Get signature
    const authRes = await fetch(imagekitAuthEndpoint);
    if (!authRes.ok) throw new Error('Falha ao obter assinatura no auth endpoint');
    const { signature, token, expire } = (await authRes.json()) as ImageKitAuth;

    const uploaded: { name: string; url: string }[] = [];
    for (const file of Array.from(files)) {
      const fileName = `${Date.now()}-${file.name}`;
      const form = new FormData();
      form.append('file', file);
      form.append('fileName', fileName);
      form.append('publicKey', imagekitPub);
      form.append('signature', signature);
      form.append('expire', String(expire));
      form.append('token', token);
      form.append('folder', '/gallery');

      const res = await fetch('https://upload.imagekit.io/api/v1/files/upload', { method: 'POST', body: form });
      if (!res.ok) throw new Error(`Falha no upload ImageKit: ${res.status}`);
      const json = await res.json();
      uploaded.push({ name: json.name || fileName, url: json.url });
    }

    // Store recent uploads locally to exibir na UI
    const recent = JSON.parse(localStorage.getItem('imagekit_recent') || '[]');
    const next = [...uploaded, ...recent].slice(0, 200);
    localStorage.setItem('imagekit_recent', JSON.stringify(next));
    // Update UI
    setGallery((prev) => [...uploaded.map((u) => ({ ...u, provider: 'imagekit' as const })), ...prev]);
  };

  const uploadToSupabase = async (files: FileList) => {
    for (const file of Array.from(files)) {
      const path = `admin/${Date.now()}-${file.name}`;
      const { error } = await supabase.storage.from('gallery').upload(path, file, { upsert: true, cacheControl: '3600' });
      if (error) throw error;
    }
    await refreshGallery();
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      if (imagekitUrlEndpoint && imagekitPub && imagekitAuthEndpoint) {
        await uploadToImageKit(files);
      } else {
        await uploadToSupabase(files);
      }
      toast({ title: 'Upload concluído', description: 'Imagens adicionadas.' });
      setFiles(null);
    } catch (err: any) {
      toast({ title: 'Falha no upload', description: err.message, variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const deleteImage = async (item: GalleryItem) => {
    if (item.provider === 'imagekit') {
      toast({ title: 'Exclusão não disponível', description: 'Exclusão do ImageKit requer backend (chave privada).', variant: 'destructive' });
      return;
    }
    const { error } = await supabase.storage.from('gallery').remove([item.name]);
    if (error) {
      toast({ title: 'Erro ao excluir', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Excluída', description: item.name });
    refreshGallery();
  };

  const saveSettings = () => {
    const data = { supabaseUrl, supabaseAnon, resendKey, mpPublic, mpAccess, imagekitPub, imagekitPriv, imagekitUrlEndpoint, imagekitAuthEndpoint };
    localStorage.setItem('admin_settings', JSON.stringify(data));
    toast({ title: 'Configurações salvas', description: 'Dev apenas. Em produção, use variáveis de ambiente.' });
  };

  const clearSettings = () => {
    localStorage.removeItem('admin_settings');
    setSupabaseUrl('');
    setSupabaseAnon('');
    setResendKey('');
    setMpPublic('');
    setMpAccess('');
    setImagekitPub('');
    setImagekitPriv('');
    setImagekitUrlEndpoint('');
    setImagekitAuthEndpoint('');
  };

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <h1 className="text-3xl font-bold">Painel Administrativo</h1>

        <Tabs defaultValue="overview" className="w-full">
          <TabsList>
            <TabsTrigger value="overview">Visão Geral</TabsTrigger>
            <TabsTrigger value="gallery">Galeria</TabsTrigger>
            <TabsTrigger value="settings">Configurações de API</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard title="Usuário atual" value={email || '—'} description="E-mail autenticado" />
              <StatCard title="Papel" value={role} description="app_metadata.role" />
              <StatCard title="Sessão" value={sessionStatus} description="Status da sessão" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
              <Card>
                <CardHeader>
                  <CardTitle>Redefinir senha por e-mail</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSendReset} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="resetEmail">E-mail do usuário</Label>
                      <Input id="resetEmail" type="email" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} required />
                    </div>
                    <Button type="submit" disabled={sendingReset}>
                      {sendingReset ? 'Enviando...' : 'Enviar e-mail de redefinição'}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Links úteis</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <a className="text-primary hover:underline" href="https://app.supabase.com/" target="_blank" rel="noreferrer">Abrir Supabase Dashboard</a>
                  <a className="text-primary hover:underline" href="/galeria">Ver Galeria pública</a>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="gallery" className="mt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Enviar imagens</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleUpload} className="space-y-4">
                    <Input type="file" multiple accept="image/*" onChange={(e) => setFiles(e.target.files)} />
                    <Button type="submit" disabled={uploading || !files || files.length === 0}>
                      {uploading ? 'Enviando...' : 'Fazer upload'}
                    </Button>
                    <p className="text-sm text-muted-foreground">
                      Se ImageKit estiver configurado, os uploads irão para ele; caso contrário, usarão o Supabase Storage.
                    </p>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Imagens</CardTitle>
                </CardHeader>
                <CardContent>
                  {gallery.length === 0 ? (
                    <p className="text-muted-foreground">Nenhuma imagem.</p>
                  ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {gallery.map((g) => (
                        <div key={`${g.provider}:${g.name}`} className="space-y-2">
                          <img src={g.url} alt={g.name} className="w-full h-32 object-cover rounded" />
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>{g.provider}</span>
                            {g.provider === 'supabase' ? (
                              <Button variant="outline" size="sm" onClick={() => deleteImage(g)}>Excluir</Button>
                            ) : (
                              <Button variant="outline" size="sm" disabled title="Requer backend">Excluir</Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="settings" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Chaves e Configurações (dev)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-warning">Não armazene chaves secretas no frontend em produção. Use variáveis de ambiente.</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label>SUPABASE_URL</Label>
                    <Input value={supabaseUrl} onChange={(e) => setSupabaseUrl(e.target.value)} placeholder="https://xxxxx.supabase.co" />
                  </div>
                  <div>
                    <Label>SUPABASE_ANON_KEY</Label>
                    <Input type="password" value={supabaseAnon} onChange={(e) => setSupabaseAnon(e.target.value)} />
                  </div>
                  <div>
                    <Label>RESEND_API_KEY</Label>
                    <Input type="password" value={resendKey} onChange={(e) => setResendKey(e.target.value)} />
                  </div>
                  <div>
                    <Label>MERCADOPAGO_PUBLIC_KEY</Label>
                    <Input type="password" value={mpPublic} onChange={(e) => setMpPublic(e.target.value)} />
                  </div>
                  <div>
                    <Label>MERCADOPAGO_ACCESS_TOKEN</Label>
                    <Input type="password" value={mpAccess} onChange={(e) => setMpAccess(e.target.value)} />
                  </div>
                  <div>
                    <Label>IMAGEKIT_PUBLIC_KEY</Label>
                    <Input type="password" value={imagekitPub} onChange={(e) => setImagekitPub(e.target.value)} />
                  </div>
                  <div>
                    <Label>IMAGEKIT_PRIVATE_KEY (não usar no front em produção)</Label>
                    <Input type="password" value={imagekitPriv} onChange={(e) => setImagekitPriv(e.target.value)} />
                  </div>
                  <div>
                    <Label>IMAGEKIT_URL_ENDPOINT</Label>
                    <Input value={imagekitUrlEndpoint} onChange={(e) => setImagekitUrlEndpoint(e.target.value)} placeholder="https://ik.imagekit.io/your_id" />
                  </div>
                  <div>
                    <Label>IMAGEKIT_AUTH_ENDPOINT (backend)</Label>
                    <Input value={imagekitAuthEndpoint} onChange={(e) => setImagekitAuthEndpoint(e.target.value)} placeholder="/api/imagekit-auth" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={saveSettings}>Salvar</Button>
                  <Button variant="outline" onClick={clearSettings}>Limpar</Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  Crie o AUTH endpoint com Netlify Functions ou Supabase Edge Functions para gerar signature/token/expire.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Admin;

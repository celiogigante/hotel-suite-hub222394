import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatCard } from '@/components/dashboard/StatCard';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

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
  const [gallery, setGallery] = useState<{ name: string; url: string }[]>([]);
  const [uploading, setUploading] = useState(false);

  // API Settings (stored in localStorage for dev convenience; do NOT put secrets in frontend in produção)
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnon, setSupabaseAnon] = useState('');
  const [resendKey, setResendKey] = useState('');
  const [mpPublic, setMpPublic] = useState('');
  const [mpAccess, setMpAccess] = useState('');
  const [imagekitPub, setImagekitPub] = useState('');
  const [imagekitPriv, setImagekitPriv] = useState('');
  const [imagekitUrlEndpoint, setImagekitUrlEndpoint] = useState('');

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
    if (error) {
      setGallery([]);
      return;
    }
    const mapped = (data ?? [])
      .filter((f) => f.name && !f.name.endsWith('/'))
      .map((f) => ({ name: f.name, url: supabase.storage.from('gallery').getPublicUrl(f.name).data.publicUrl }));
    setGallery(mapped);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const path = `admin/${Date.now()}-${file.name}`;
        const { error } = await supabase.storage.from('gallery').upload(path, file, { upsert: true, cacheControl: '3600' });
        if (error) throw error;
      }
      toast({ title: 'Upload concluído', description: 'Imagens adicionadas à galeria.' });
      setFiles(null);
      await refreshGallery();
    } catch (err: any) {
      toast({ title: 'Falha no upload', description: err.message, variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const deleteImage = async (name: string) => {
    const { error } = await supabase.storage.from('gallery').remove([name]);
    if (error) {
      toast({ title: 'Erro ao excluir', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Excluída', description: name });
    refreshGallery();
  };

  const saveSettings = () => {
    const data = { supabaseUrl, supabaseAnon, resendKey, mpPublic, mpAccess, imagekitPub, imagekitPriv, imagekitUrlEndpoint };
    localStorage.setItem('admin_settings', JSON.stringify(data));
    toast({ title: 'Configurações salvas', description: 'Apenas para desenvolvimento. Para produção, use variáveis de ambiente.' });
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
                    <p className="text-sm text-muted-foreground">Crie o bucket público "gallery" no Supabase Storage.</p>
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
                        <div key={g.name} className="space-y-2">
                          <img src={g.url} alt={g.name} className="w-full h-32 object-cover rounded" />
                          <Button variant="outline" size="sm" onClick={() => deleteImage(g.name)}>Excluir</Button>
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
                <p className="text-sm text-warning">Não armazene chaves secretas no frontend em produção. Use variáveis de ambiente no provedor de hospedagem.</p>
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
                    <Label>IMAGEKIT_PRIVATE_KEY</Label>
                    <Input type="password" value={imagekitPriv} onChange={(e) => setImagekitPriv(e.target.value)} />
                  </div>
                  <div>
                    <Label>IMAGEKIT_URL_ENDPOINT</Label>
                    <Input value={imagekitUrlEndpoint} onChange={(e) => setImagekitUrlEndpoint(e.target.value)} placeholder="https://ik.imagekit.io/your_id" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={saveSettings}>Salvar</Button>
                  <Button variant="outline" onClick={clearSettings}>Limpar</Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  Produção: configure via variáveis de ambiente no seu provedor (ex: Netlify/Vercel) ou conecte MCPs.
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

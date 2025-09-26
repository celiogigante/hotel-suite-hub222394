import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { StatCard } from '@/components/dashboard/StatCard';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

const Admin = () => {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('user');
  const [resetEmail, setResetEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      const user = data.user;
      setEmail(user?.email || '');
      const isAdmin = !!user && (user.app_metadata as any)?.role === 'admin';
      setRole(isAdmin ? 'admin' : 'user');
      setResetEmail(user?.email || '');
    });
    return () => { mounted = false; };
  }, []);

  const sessionStatus = useMemo(() => (email ? 'Ativa' : 'Indisponível'), [email]);

  const handleSendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) throw error;
      toast({ title: 'E-mail enviado', description: 'Se existir conta, o e-mail de redefinição foi enviado.' });
    } catch (err: any) {
      toast({ title: 'Falha ao enviar', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <h1 className="text-3xl font-bold">Painel Administrativo</h1>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard title="Usuário atual" value={email || '—'} description="E-mail autenticado" />
          <StatCard title="Papel" value={role} description="app_metadata.role" />
          <StatCard title="Sessão" value={sessionStatus} description="Status da sessão" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                <Button type="submit" disabled={loading}>
                  {loading ? 'Enviando...' : 'Enviar e-mail de redefinição'}
                </Button>
              </form>
              <p className="text-sm text-muted-foreground mt-4">
                Para promover usuários a admin, use o SQL no Supabase para definir app_metadata.role = 'admin'.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Links úteis</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <a className="text-primary hover:underline" href="https://app.supabase.com/" target="_blank" rel="noreferrer">Abrir Supabase Dashboard</a>
              <a className="text-primary hover:underline" href="/" >Voltar ao site</a>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Admin;

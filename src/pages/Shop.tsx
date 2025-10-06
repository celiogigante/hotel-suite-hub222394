import { useEffect, useMemo, useState } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { useAuth } from '@/hooks/useAuth';
import { Footer } from '@/components/layout/Footer';
import RoomShop from '@/components/client/RoomShop';
import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

export default function Shop() {
  const { hotelId } = useHotel();
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [ready, setReady] = useState<boolean>(false);

  const msg = useMemo(() => {
    try { return new URLSearchParams(window.location.search).get('msg') || ''; } catch { return ''; }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!hotelId) return;
      try {
        const s = await functionsApi.getHotelSettings(hotelId);
        if (active && s?.data?.logo_url) setLogoUrl(String(s.data.logo_url));
      } catch {}
    })();
    return () => { active = false; };
  }, [hotelId]);

  const handleContinue = () => {
    const e = email.trim();
    if (!e) return;
    try { localStorage.setItem('shop_email', e); } catch {}
    setReady(true);
  };

  const { user, isAdmin } = useAuth();

  useEffect(() => {
    try {
      const prev = localStorage.getItem('shop_email');
      if (prev) { setEmail(prev); setReady(true); return; }
    } catch {}

    if (isAdmin && user?.email) {
      // Admins open the shop directly and can browse without check-in
      setEmail(user.email);
      setReady(true);
    }
  }, [isAdmin, user]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-20 container mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="max-w-3xl mx-auto space-y-6 text-center">
          {logoUrl && (
            <div className="flex justify-center"><img src={logoUrl} alt="Logo do Hotel" className="h-16 object-contain" /></div>
          )}
          <h1 className="text-3xl md:text-4xl font-bold">Lojinha do Quarto</h1>
          {msg && <p className="text-muted-foreground">{msg}</p>}
        </div>

        {!ready && (
          <div className="max-w-md mx-auto mt-8">
            <Card>
              <CardContent className="p-6 space-y-4">
                <div className="text-sm text-muted-foreground text-center">Informe seu e-mail para localizar sua estadia e liberar os pedidos.</div>
                <div>
                  <Label>E-mail</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" />
                </div>
                <Button className="w-full" onClick={handleContinue}>Continuar</Button>
              </CardContent>
            </Card>
          </div>
        )}

        {ready && hotelId && (
          <div className="max-w-5xl mx-auto mt-8">
            <RoomShop hotelId={hotelId} emailHint={email} allowBrowseWithoutCheckin />
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';

export default function QrCodesPanel() {
  const { toast } = useToast();
  const { hotelId } = useHotel();
  const [logo, setLogo] = useState<string>('');
  const [phrase, setPhrase] = useState<string>('Aponte a câmera para pedir do seu quarto');
  const [url, setUrl] = useState<string>('');
  const [qrUrl, setQrUrl] = useState<string>('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const base = `${window.location.origin}/lojinha`;
        setUrl(base);
        if (hotelId) {
          const s = await functionsApi.getHotelSettings(hotelId);
          const logoUrl = s?.data?.logo_url ? String(s.data.logo_url) : '';
          setLogo(logoUrl);
        }
      } catch {}
    })();
  }, [hotelId]);

  const shopUrlWithMsg = useMemo(() => {
    const u = new URL(url || `${window.location.origin}/lojinha`, window.location.origin);
    if (phrase && phrase.trim()) u.searchParams.set('msg', phrase.trim());
    return u.toString();
  }, [url, phrase]);

  const buildQr = () => {
    const size = 1000;
    const encoded = encodeURIComponent(shopUrlWithMsg);
    const q = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&qzone=2&data=${encoded}`;
    setQrUrl(q);
  };

  const buildPoster = async () => {
    try {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const W = 2000, H = 2600;
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      const loadImg = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

      const qrSrc = qrUrl || (() => { const size = 1500; return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&qzone=2&data=${encodeURIComponent(shopUrlWithMsg)}`; })();
      const qr = await loadImg(qrSrc);

      const pad = 120;
      const qrSize = Math.min(W - pad * 2, H - pad * 4);
      const qrX = (W - qrSize) / 2;
      const qrY = 600;

      if (logo) {
        try {
          const lg = await loadImg(logo);
          const ratio = lg.width / lg.height;
          const targetH = 200;
          const targetW = Math.min(Math.round(targetH * ratio), W - pad * 2);
          const lx = (W - targetW) / 2;
          const ly = 200;
          ctx.drawImage(lg, lx, ly, targetW, targetH);
        } catch {}
      }

      ctx.drawImage(qr, qrX, qrY, qrSize, qrSize);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 64px system-ui, -apple-system, Segoe UI, Roboto, Inter, Arial';
      ctx.textAlign = 'center';
      const lines = (phrase || '').trim() ? [phrase.trim()] : [];
      lines.forEach((line, i) => {
        ctx.fillText(line, W / 2, qrY + qrSize + 120 + i * 72);
      });

      toast({ title: 'Pôster gerado', description: 'Clique em Baixar pôster para salvar a imagem.' });
    } catch (e:any) {
      toast({ title: 'Erro ao gerar pôster', description: e?.message || String(e), variant: 'destructive' });
    }
  };

  const downloadCanvas = () => {
    try {
      const canvas = canvasRef.current; if (!canvas) return;
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = 'qr-lojinha.png';
      a.click();
    } catch {}
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>QR Code da Lojinha</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label>Frase (aparece no pôster e na página)</Label>
            <Input value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder="Ex.: Aponte a câmera para pedir do seu quarto" />
          </div>
          <div>
            <Label>Logo do hotel (URL)</Label>
            <Input value={logo} onChange={(e) => setLogo(e.target.value)} placeholder="https://.../logo.png" />
          </div>
          <div className="md:col-span-2">
            <Label>URL da Lojinha</Label>
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://seuhotel.com/lojinha" />
            <div className="text-xs text-muted-foreground mt-1 break-all">Final: {shopUrlWithMsg}</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={buildQr}>Gerar QR</Button>
          <Button variant="outline" onClick={buildPoster}>Gerar pôster (alta resolução)</Button>
          <Button variant="secondary" onClick={downloadCanvas}>Baixar pôster</Button>
          {qrUrl && (
            <a href={qrUrl} download className="inline-flex"><Button variant="outline">Baixar QR PNG</Button></a>
          )}
        </div>
        <div className="grid gap-4 md:grid-cols-2 mt-2">
          <div className="border rounded p-3 min-h-[300px] flex items-center justify-center bg-white">
            {qrUrl ? (
              <img src={qrUrl} alt="QR Code" className="max-w-full h-auto" />
            ) : (
              <div className="text-sm text-muted-foreground">Gere o QR para pré-visualizar aqui</div>
            )}
          </div>
          <div className="border rounded p-3 bg-white">
            <canvas ref={canvasRef} className="w-full h-auto" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

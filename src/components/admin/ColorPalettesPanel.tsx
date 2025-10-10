import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useHotel } from '@/hooks/useHotel';
import { persistPaletteTokens, PALETTE_TOKEN_KEYS } from '@/hooks/useThemePalette';
import functionsApi, { ColorPalette, isEdgeUnavailable } from '@/lib/functionsApi';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const TOKEN_KEYS = Array.from(new Set([...PALETTE_TOKEN_KEYS]));

function currentTokens(): Record<string, string> {
  const out: Record<string, string> = {};
  if (typeof window === 'undefined') return out;
  const cs = getComputedStyle(document.documentElement);
  TOKEN_KEYS.forEach((key) => {
    const value = cs.getPropertyValue(`--${key}`).trim();
    if (value) out[key] = value;
  });
  return out;
}

type ColorPalettesPanelProps = {
  hotelId?: string | null;
};

const ColorPalettesPanel: React.FC<ColorPalettesPanelProps> = ({ hotelId: providedHotelId }) => {
  const { hotelId: contextHotelId } = useHotel();
  const hotelId = providedHotelId ?? contextHotelId ?? null;
  const [loading, setLoading] = useState(true);
  const [palettes, setPalettes] = useState<ColorPalette[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [tokensJson, setTokensJson] = useState('');

  const parsedTokens = useMemo(() => {
    try { return tokensJson ? JSON.parse(tokensJson) : {}; } catch { return {}; }
  }, [tokensJson]);

  const [tokensObj, setTokensObj] = useState<Record<string,string>>(() => {
    try { const initial = JSON.parse(localStorage.getItem('admin_settings_tokens')||'{}'); return Object.keys(initial).length ? initial : currentTokens(); } catch { return currentTokens(); }
  });
  const originalTokensRef = useRef<Record<string,string> | null>(null);

  useEffect(() => {
    // Keep tokensJson in sync when tokensObj changes
    setTokensJson(JSON.stringify(tokensObj, null, 2));
  }, [tokensObj]);

  useEffect(() => {
    // when tokensJson changes (eg: load/edit), update tokensObj
    try {
      const parsed = tokensJson ? JSON.parse(tokensJson) : {};
      setTokensObj((prev) => ({ ...prev, ...parsed }));
    } catch {}
  }, [tokensJson]);

  useEffect(() => {
    // store original on first load
    if (!originalTokensRef.current) originalTokensRef.current = { ...tokensObj };
  }, [tokensObj]);

  const isHexString = (v: string) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim());
  const normalizeHex = (v: string) => {
    const s = v.trim();
    if (!s) return '#000000';
    if (!s.startsWith('#')) return s;
    if (s.length === 4) {
      // #rgb -> #rrggbb
      return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase();
    }
    return s.toLowerCase();
  };

  const hslToHex = (hslStr: string) => {
    const m = String(hslStr).trim().match(/^(\d+)\s+(\d+)%\s+(\d+)%/);
    if (!m) return undefined;
    const h = Number(m[1]) % 360;
    const s = Number(m[2]) / 100;
    const l = Number(m[3]) / 100;
    const a = s * Math.min(l, 1 - l);
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color);
    };
    const r = f(0), g = f(8), b = f(4);
    const toHex = (n: number) => n.toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  };

  const hexToHslString = (hex: string) => {
    try {
      const h = hex.replace('#','');
      const r = parseInt(h.substring(0,2),16)/255;
      const g = parseInt(h.substring(2,4),16)/255;
      const b = parseInt(h.substring(4,6),16)/255;
      const max = Math.max(r,g,b), min = Math.min(r,g,b);
      let hh = 0, s = 0;
      const l = (max+min)/2;
      if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d/(2-max-min) : d/(max+min);
        switch(max){
          case r: hh = (g-b)/d + (g<b?6:0); break;
          case g: hh = (b-r)/d + 2; break;
          case b: hh = (r-g)/d + 4; break;
        }
        hh = Math.round(hh*60);
      }
      return `${Math.round(hh)} ${Math.round(s*100)}% ${Math.round(l*100)}%`;
    } catch { return hex; }
  };

  const onColorPickerChange = (key: string, hex: string) => {
    const nx = normalizeHex(hex);
    const hsl = hexToHslString(nx);
    setTokensObj((prev) => ({ ...prev, [key]: hsl }));
  };

  const onTokenChange = (key: string, value: string) => {
    setTokensObj((prev) => ({ ...prev, [key]: value }));
  };

  const load = async () => {
    if (!hotelId) {
      setPalettes([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await functionsApi.getColorPalettes({ hotel_id: hotelId });
      setPalettes((res?.data as any) || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [hotelId]);

  const resetForm = () => {
    setEditing(null);
    setName('');
    setIsDefault(false);
    setTokensJson(JSON.stringify(currentTokens(), null, 2));
  };

  useEffect(() => { resetForm(); }, [hotelId]);

  const seed = async () => {
    if (!hotelId) return;
    setLoading(true);
    try {
      const res = await functionsApi.seedDefaultPalettes(hotelId);
      const rows = (res && (res as any).data) || [];
      if (!Array.isArray(rows) || rows.length === 0) throw new Error('Nenhuma paleta retornada');
      setPalettes(rows);
      const def = rows.find((r:any) => r.is_default) || rows[0];
      if (def?.tokens) applyTokens(def.tokens, true);
      toast({ title: 'Paletas criadas', description: `${rows.length} paleta(s)` });
    } catch (e:any) {
      toast({ title: 'Erro ao gerar paletas', description: e?.message || String(e), variant: 'destructive' });
    } finally { setLoading(false); }
  };

  const create = async () => {
    if (!hotelId) return;
    try {
      const payload = { hotel_id: hotelId, name: name || 'Nova paleta', tokens: parsedTokens, is_default: isDefault };
      const res = await functionsApi.createColorPalette(payload);
      const rows = (res && (res as any).data) || [];
      if (!Array.isArray(rows) || rows.length === 0) throw new Error('Falha ao criar');
      setPalettes((prev) => [rows[0], ...prev]);
      if (isDefault && rows[0]?.tokens) applyTokens(rows[0].tokens, true);
      resetForm();
      toast({ title: 'Paleta criada' });
    } catch (e:any) {
      toast({ title: 'Erro ao criar', description: e?.message || String(e), variant: 'destructive' });
    }
  };

  const update = async (id: string) => {
    if (!hotelId) return;
    try {
      const res = await functionsApi.updateColorPalette({ id, hotel_id: hotelId, name, tokens: parsedTokens, is_default: isDefault });
      const rows = (res && (res as any).data) || [];
      if (!Array.isArray(rows) || rows.length === 0) throw new Error('Falha ao atualizar');
      const row = rows[0];
      setPalettes((prev) => prev.map((p) => (p.id === id ? row : (row.is_default ? { ...p, is_default: false } : p))));
      setEditing(null);
      toast({ title: 'Paleta atualizada' });
      if (row.is_default && row.tokens) applyTokens(row.tokens, true);
    } catch (e:any) {
      toast({ title: 'Erro ao atualizar', description: e?.message || String(e), variant: 'destructive' });
    }
  };

  const remove = async (id: string) => {
    try {
      await functionsApi.deleteColorPalette(id);
      setPalettes((prev) => prev.filter((p) => p.id !== id));
      toast({ title: 'Paleta removida' });
    } catch (e:any) {
      toast({ title: 'Erro ao remover', description: e?.message || String(e), variant: 'destructive' });
    }
  };

  const makeDefault = async (p: ColorPalette) => {
    if (!hotelId) return;
    try {
      // Guard: if edge unavailable, show actionable message
      try {
        const { isEdgeUnavailable } = await import('@/lib/functionsApi');
        if (typeof isEdgeUnavailable === 'function' && isEdgeUnavailable()) {
          toast({ title: 'Edge inacessível', description: 'Funções Edge indisponíveis. Verifique deploy e variáveis (SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY) nas Functions.', variant: 'destructive' });
          return;
        }
      } catch {}

      await functionsApi.updateColorPalette({ id: p.id, hotel_id: hotelId, is_default: true });
      setPalettes((prev) => prev.map((x) => ({ ...x, is_default: x.id === p.id })));
      applyTokens(p.tokens, true);
      toast({ title: 'Definida como padrão', description: p.name });
    } catch (e:any) {
      const msg = e?.message || String(e);
      if (msg.includes('Failed to fetch')) {
        toast({ title: 'Erro de rede', description: 'Não foi possível contatar as Edge Functions. Verifique se as Functions estão publicadas e se SUPABASE_URL está correta.', variant: 'destructive' });
      } else {
        toast({ title: 'Erro ao definir padrão', description: msg, variant: 'destructive' });
      }
    }
  };

  const applyTokens = (tokens: Record<string,string>, shouldPersist = false) => {
    try {
      window.dispatchEvent(new CustomEvent('palette:apply', { detail: { tokens, persist: shouldPersist } }));
      if (shouldPersist && hotelId) persistPaletteTokens(hotelId, tokens);
    } catch {}
  };

  const startEdit = (p: ColorPalette) => {
    setEditing(p.id);
    setName(p.name);
    setIsDefault(!!p.is_default);
    setTokensJson(JSON.stringify(p.tokens, null, 2));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Paletas de cores</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end gap-3">
          <div className="flex-1">
            <Label>Nome</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Luxo Dourado" />
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={isDefault} onCheckedChange={(v) => setIsDefault(!!v)} />
            <Label>Padrão</Label>
          </div>
          <Button onClick={editing ? () => update(editing!) : create} disabled={!hotelId}>{editing ? 'Salvar' : 'Criar'}</Button>
          <Button variant="outline" onClick={resetForm}>Limpar</Button>
          <Button variant="secondary" onClick={() => setTokensJson(JSON.stringify(currentTokens(), null, 2))}>Capturar do site</Button>
        </div>
        <div>
          <Label>Editor visual de paleta</Label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
            {/* Preview */}
            <div className="border rounded p-3">
              <div className="mb-2 font-medium">Preview</div>
              <div className="rounded overflow-hidden shadow-sm" style={{ border: '1px solid rgba(0,0,0,0.06)' }}>
                {/* navbar preview */}
                <div style={{ background: `var(--navbar-background-color, hsl(var(--navbar-background)))`, color: `var(--navbar-foreground-color, hsl(var(--navbar-foreground)))`, padding: '12px 16px' }}>
                  <div style={{ maxWidth: 980, margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontWeight: 700 }}>Hotel Modelo</div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button style={{ background: 'var(--primary)', color: 'var(--primary-foreground)', borderRadius: 6, padding: '6px 10px', border: 'none' }}>Reservar</button>
                      <button style={{ background: 'transparent', color: 'var(--navbar-foreground-color)', borderRadius: 6, padding: '6px 10px', border: 'none' }}>Entrar</button>
                    </div>
                  </div>
                </div>
                {/* content preview */}
                <div style={{ padding: 16, background: 'var(--background-color, hsl(var(--background)))', color: 'var(--foreground-color, hsl(var(--foreground)))' }}>
                  <h3 style={{ margin: 0 }}>Título de exemplo</h3>
                  <p style={{ marginTop: 8 }}>Parágrafo de exemplo para visualizar contraste entre texto e fundo.</p>
                  <button style={{ marginTop: 12, background: 'var(--primary)', color: 'var(--primary-foreground)', padding: '8px 12px', borderRadius: 6, border: 'none' }}>Botão primário</button>
                </div>
                {/* footer preview */}
                <div style={{ background: `var(--footer-background-color, hsl(var(--footer-background)))`, color: `var(--footer-foreground-color, hsl(var(--footer-foreground)))`, padding: '12px 16px' }}>
                  <div style={{ maxWidth: 980, margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontSize: 12 }}>© Exemplo</div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <a style={{ color: 'inherit' }}>Privacidade</a>
                      <a style={{ color: 'inherit' }}>Termos</a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => { setTokensJson(JSON.stringify(currentTokens(), null, 2)); toast({ title: 'Capturado do site' }); }}>Capturar do site</Button>
                <Button size="sm" variant="outline" onClick={() => { setTokensJson(originalTokensRef.current ? JSON.stringify(originalTokensRef.current, null, 2) : JSON.stringify(currentTokens(), null, 2)); toast({ title: 'Resetado para original' }); }}>Resetar edição</Button>
                <Button size="sm" variant="outline" onClick={async () => {
                  if (!hotelId) return; setLoading(true);
                  try {
                    const res = await functionsApi.getColorPalettes({ hotel_id: hotelId });
                    const rows = (res && (res as any).data) || [];
                    const def = rows.find((r:any) => r.is_default) || rows[0];
                    if (def?.tokens) { setTokensJson(JSON.stringify(def.tokens, null, 2)); toast({ title: 'Revertido ao padrão' }); }
                  } catch (e:any) { toast({ title: 'Erro', description: e?.message || String(e), variant: 'destructive' }); }
                  setLoading(false);
                }}>Reverter ao padrão</Button>
              </div>
            </div>

            {/* Token editor */}
            <div className="border rounded p-3">
              <div className="mb-2 font-medium">Tokens</div>
              <div className="grid grid-cols-1 gap-2">
                {/* token inputs will be rendered below */}
                {TOKEN_KEYS.map((k) => {
                  const val = tokensObj[k] ?? '';
                  const isGradient = /gradient\(|rgba?\(|hsla?\(|linear-gradient/i.test(String(val));
                  const isHslNumbers = /^\s*\d+\s+\d+%\s+\d+%\s*$/i.test(String(val));
                  const hexFromHsl = isHslNumbers ? hslToHex(String(val)) : (isHexString(String(val)) ? normalizeHex(String(val)) : undefined);
                  return (
                    <div key={k} className="flex items-center gap-2">
                      <div className="w-40 text-sm text-muted-foreground">{k}</div>
                      <div className="flex-1 flex items-center gap-2">
                        {!isGradient && (
                          <>
                            <input type="color" value={hexFromHsl || '#000000'} onChange={(e) => onColorPickerChange(k, e.target.value)} className="w-10 h-8 p-0 border-0" />
                            <input className="flex-1 p-2 rounded border" value={tokensObj[k] ?? ''} onChange={(e) => onTokenChange(k, e.target.value)} />
                          </>
                        )}
                        {isGradient && (
                          <input className="flex-1 p-2 rounded border" value={tokensObj[k] ?? ''} onChange={(e) => onTokenChange(k, e.target.value)} />
                        )}
                      </div>
                    </div>
                  );
                })}

                <div className="mt-2 text-xs text-muted-foreground">Você pode editar qualquer token; use formatos H S% L% (ex: "210 15% 15%"), hex (#rrggbb) ou gradientes.</div>

                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={() => { setTokensJson(JSON.stringify(tokensObj, null, 2)); toast({ title: 'Tokens atualizados (JSON)' }); }}>Atualizar JSON</Button>
                  <Button size="sm" variant="secondary" onClick={() => { applyTokens(tokensObj, false); toast({ title: 'Ajuste aplicado (preview)' }); }}>Aplicar preview</Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={seed} disabled={loading || !hotelId}>Gerar paletas padrão</Button>
          <Button variant="secondary" disabled={loading || !hotelId || palettes.length === 0 || isEdgeUnavailable()} onClick={async () => {
            if (!hotelId) return;
            if (isEdgeUnavailable()) { toast({ title: 'Edge inacessível', description: 'Não é possível recalcular: Edge Functions indisponíveis.', variant: 'destructive' }); return; }
            setLoading(true);
            try {
              const updates = await Promise.all(palettes.map(async (p) => {
                try {
                  const res = await functionsApi.updateColorPalette({ id: p.id, hotel_id: hotelId, tokens: p.tokens });
                  const rows = (res && (res as any).data) || [];
                  return rows[0] || p;
                } catch { return p; }
              }));
              setPalettes(updates);
              toast({ title: 'Contraste recalculado', description: `${updates.length} paleta(s) atualizadas` });
            } catch (e:any) {
              toast({ title: 'Erro ao recalcular', description: e?.message || String(e), variant: 'destructive' });
            } finally { setLoading(false); }
          }}>Recalcular contraste (todas)</Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {palettes.map((p) => (
            <div key={p.id} className={cn('rounded border p-4', p.is_default ? 'ring-2 ring-primary' : '')}>
              <div className="flex items-center justify-between">
                <div className="font-medium">
                  {p.name}
                  {p.is_default ? <span className="ml-2 text-xs text-primary">(padrão)</span> : null}
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => applyTokens(p.tokens)}>Aplicar</Button>
                  {!p.is_default && <Button size="sm" onClick={() => makeDefault(p)}>Tornar padrão</Button>}
                  <Button size="sm" variant="outline" onClick={() => startEdit(p)}>Editar</Button>
                  <Button size="sm" variant="outline" onClick={async () => {
                    if (!hotelId) return;
                    if (isEdgeUnavailable()) { toast({ title: 'Edge inacessível', description: 'Não é possível recalcular: Edge Functions indisponíveis.', variant: 'destructive' }); return; }
                    try {
                      const res = await functionsApi.updateColorPalette({ id: p.id, hotel_id: hotelId, tokens: p.tokens });
                      const rows = (res && (res as any).data) || [];
                      const row = rows[0] || null;
                      if (row) setPalettes((prev) => prev.map((x) => (x.id === p.id ? row : x)));
                      toast({ title: 'Contraste recalculado', description: p.name });
                    } catch (e:any) {
                      toast({ title: 'Erro ao recalcular', description: e?.message || String(e), variant: 'destructive' });
                    }
                  }}>Recalcular contraste</Button>
                  <Button size="sm" variant="destructive" onClick={() => remove(p.id)}>Excluir</Button>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2">
                <div className="h-10 rounded" style={{ backgroundColor: `hsl(${p.tokens.primary || '0 0% 0%'})` }} />
                <div className="h-10 rounded" style={{ backgroundColor: `hsl(${p.tokens.secondary || '0 0% 50%'})` }} />
                <div className="h-10 rounded" style={{ backgroundColor: `hsl(${p.tokens.accent || '0 0% 80%'})` }} />
                <div className="h-10 rounded" style={{ backgroundColor: `hsl(${p.tokens.background || '0 0% 98%'})`, border: '1px solid hsl(var(--border))' }} />
              </div>
            </div>
          ))}
          {(!palettes || palettes.length === 0) && !loading && (
            <div className="text-sm text-muted-foreground">Nenhuma paleta. Use "Gerar paletas padrão" para começar.</div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default ColorPalettesPanel;

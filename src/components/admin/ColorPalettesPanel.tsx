import React, { useEffect, useMemo, useState } from 'react';
import { useHotel } from '@/hooks/useHotel';
import { persistPaletteTokens } from '@/hooks/useThemePalette';
import functionsApi, { ColorPalette } from '@/lib/functionsApi';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const KNOWN_KEYS = [
  'background','foreground','card','card-foreground','popover','popover-foreground',
  'primary','primary-foreground','primary-hover','primary-light',
  'secondary','secondary-foreground','secondary-hover',
  'accent','accent-foreground','muted','muted-foreground',
  'success','success-foreground','warning','warning-foreground',
  'destructive','destructive-foreground','border','input','ring'
];

function currentTokens(): Record<string,string> {
  const out: Record<string,string> = {};
  if (typeof window === 'undefined') return out;
  const cs = getComputedStyle(document.documentElement);
  KNOWN_KEYS.forEach((k) => {
    const v = cs.getPropertyValue(`--${k}`).trim();
    if (v) out[k] = v;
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
      await functionsApi.updateColorPalette({ id: p.id, hotel_id: hotelId, is_default: true });
      setPalettes((prev) => prev.map((x) => ({ ...x, is_default: x.id === p.id })));
      applyTokens(p.tokens, true);
      toast({ title: 'Definida como padrão', description: p.name });
    } catch (e:any) {
      toast({ title: 'Erro ao definir padrão', description: e?.message || String(e), variant: 'destructive' });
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
          <Label>Tokens (JSON)</Label>
          <Textarea value={tokensJson} onChange={(e) => setTokensJson(e.target.value)} rows={10} />
          <div className="text-xs text-muted-foreground mt-1">Chaves conhecidas: {KNOWN_KEYS.join(', ')}</div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={seed} disabled={loading || !hotelId}>Gerar paletas padrão</Button>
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

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import AmenityPicker from '@/components/forms/AmenityPicker';
import { getAmenityLabel, getAmenityIcon } from '@/lib/amenities';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import functionsApi from '@/lib/functionsApi';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

function RoomTypesDebug({ hotelId }: { hotelId?: string | null }) {
  const [out, setOut] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const runFunctions = async () => {
    setLoading(true);
    try {
      const t = await functionsApi.getRoomTypes(hotelId || undefined);
      const r = await functionsApi.getRooms({ hotel_id: hotelId });
      setOut(JSON.stringify({ room_types: t, rooms: r }, null, 2));
    } catch (e:any) { setOut('Error: '+(e?.message||String(e))); }
    setLoading(false);
  };
  const runSupabase = async () => {
    setLoading(true);
    try {
      const typesQ = (supabase as any).from('room_types').select('*');
      const roomsQ = (supabase as any).from('rooms').select('*');
      if (hotelId) { typesQ.eq('hotel_id', hotelId); roomsQ.eq('hotel_id', hotelId); }
      const [{ data: t }, { data: r }] = await Promise.all([typesQ, roomsQ]);
      setOut(JSON.stringify({ room_types: t, rooms: r }, null, 2));
    } catch (e:any) { setOut('Error: '+(e?.message||String(e))); }
    setLoading(false);
  };
  return (
    <div className="flex items-center gap-2">
      <Button size="sm" variant="ghost" onClick={runFunctions} disabled={loading}>Debug Functions</Button>
      <Button size="sm" variant="ghost" onClick={runSupabase} disabled={loading}>Debug Supabase</Button>
      {out && <pre className="mt-2 max-h-48 overflow-auto text-xs bg-muted p-2 rounded w-full">{out}</pre>}
    </div>
  );
}

interface RoomStats {
  total: number;
  active: number;
}

interface RoomTypeItem {
  id: string;
  hotel_id: string;
  name: string;
  description: string | null;
  basePrice: number;
  maxGuests: number;
  size: string | null;
  amenities: string[];
  features: string[];
  images: string[];
  active: boolean;
  published: boolean;
  slug: string;
  roomStats: RoomStats;
}

interface RoomTypeForm {
  id?: string;
  hotel_id: string;
  name: string;
  description: string;
  base_price: string;
  max_guests: string;
  size: string;
  amenities: string;
  features: string;
  images: string;
  active: boolean;
  published: boolean;
}

interface RoomItem {
  id: string;
  hotel_id: string;
  room_type_id: string;
  room_number: string;
  floor: number | null;
  is_active: boolean;
}

type RoomsByType = Record<string, RoomItem[]>;

type StatsMap = Map<string, RoomStats>;

const ensureStringArray = (value: unknown): string[] => {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {}
    return trimmed
      .split(/[\n,]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>)
      .map((item) => String(item).trim())
      .filter(Boolean);
  }
  return [];
};

const parseListInput = (value: string): string[] => value
  .split(/[\n,]+/)
  .map((item) => item.trim())
  .filter(Boolean);

const parseImagesInput = (value: string): string[] => value
  .split(/\n+/)
  .map((item) => item.trim())
  .filter(Boolean);

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number.isFinite(value) ? value : 0);

const slugify = (value: string): string => value
  .normalize('NFD')
  .replace(/[^\w\s-]/g, '')
  .trim()
  .replace(/\s+/g, '-')
  .replace(/-+/g, '-')
  .toLowerCase();

const defaultStats: RoomStats = { total: 0, active: 0 };

const normalizeRoomType = (row: any): RoomTypeItem => {
  const basePrice = Number(row.base_price ?? row.basePrice ?? row.price ?? 0);
  const maxGuests = Number(row.max_guests ?? row.maxGuests ?? row.capacity ?? 1);
  const amenities = ensureStringArray(row.amenities);
  const features = ensureStringArray(row.features);
  const images = ensureStringArray(row.images);
  const size = row.size ?? row.room_size ?? null;
  const active = row.is_active ?? row.active ?? true;
  const published = row.published ?? row.is_public ?? true;
  const slug = row.slug && String(row.slug).trim() ? row.slug : slugify(row.name ?? '');

  return {
    id: String(row.id),
    hotel_id: String(row.hotel_id || ''),
    name: row.name ?? 'Sem título',
    description: row.description ?? null,
    basePrice: Number.isFinite(basePrice) ? basePrice : 0,
    maxGuests: Number.isFinite(maxGuests) ? maxGuests : 1,
    size: typeof size === 'string' && size.trim() ? size.trim() : null,
    amenities,
    features,
    images,
    active: !!active,
    published: !!published,
    slug,
    roomStats: defaultStats,
  };
};

const normalizeRoom = (row: any): RoomItem => {
  const floorValue = row.floor ?? row.level ?? null;
  let floor: number | null = null;
  if (typeof floorValue === 'number' && Number.isFinite(floorValue)) {
    floor = floorValue;
  } else if (typeof floorValue === 'string') {
    const parsed = Number(floorValue);
    if (Number.isFinite(parsed)) floor = parsed;
  }

  return {
    id: String(row.id),
    hotel_id: String(row.hotel_id || ''),
    room_type_id: row.room_type_id ? String(row.room_type_id) : '',
    room_number: String(row.room_number ?? row.number ?? ''),
    floor,
    is_active: row.is_active ?? row.active ?? row.status !== 'maintenance',
  };
};

const createEmptyForm = (hotelId: string): RoomTypeForm => ({
  hotel_id: hotelId,
  name: '',
  description: '',
  base_price: '',
  max_guests: '',
  size: '',
  amenities: '',
  features: '',
  images: '',
  active: true,
  published: true,
});

export default function RoomTypesPanel({ hotelId }: { hotelId: string }) {
  const { toast } = useToast();
  const [roomTypes, setRoomTypes] = useState<RoomTypeItem[]>([]);
  const [roomsByType, setRoomsByType] = useState<RoomsByType>({});
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<RoomTypeForm>(() => createEmptyForm(hotelId));
  const [saving, setSaving] = useState(false);

  const slugPreview = useMemo(() => slugify(form.name || ''), [form.name]);

  const assignStats = useCallback((types: RoomTypeItem[], rooms: RoomItem[]) => {
    const grouped: RoomsByType = {};
    rooms.forEach((room) => {
      const key = room.room_type_id || 'unassigned';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(room);
    });

    const stats: StatsMap = new Map();
    types.forEach((type) => {
      const bucket = grouped[type.id] || [];
      const total = bucket.length;
      const active = bucket.filter((item) => !!item.is_active).length;
      stats.set(type.id, { total, active });
    });

    setRoomsByType(grouped);
    setRoomTypes(types.map((type) => ({ ...type, roomStats: stats.get(type.id) ?? defaultStats })));
  }, []);

  const load = useCallback(async () => {
    // If no hotelId provided, attempt to fetch all room types & rooms
    setLoading(true);
    try {
      const [typesResponse, roomsResponse] = await Promise.all([
        functionsApi.getRoomTypes(hotelId || undefined),
        functionsApi.getRooms(hotelId ? { hotel_id: hotelId } : {}),
      ]);
      console.debug('RoomTypesPanel.load - getRoomTypes response:', typesResponse);
      console.debug('RoomTypesPanel.load - getRooms response:', roomsResponse);

      let typeRows = Array.isArray(typesResponse?.data)
        ? typesResponse.data
        : Array.isArray(typesResponse)
          ? typesResponse
          : [];
      let roomRows = Array.isArray(roomsResponse?.data)
        ? roomsResponse.data
        : Array.isArray(roomsResponse)
          ? roomsResponse
          : [];

      // Fallback to direct Supabase if functions API returned nothing
      if ((typeRows.length === 0 && roomRows.length === 0) || (typesResponse && (typesResponse.ok === false || (typesResponse.error && !typeRows.length)))) {
        try {
          const { supabase } = await import('@/integrations/supabase/client');
          const typesQ = (supabase as any).from('room_types').select('*');
          const roomsQ = (supabase as any).from('rooms').select('*');
          if (hotelId) {
            typesQ.eq('hotel_id', hotelId);
            roomsQ.eq('hotel_id', hotelId);
          }
          const [{ data: typesData }, { data: roomsData }] = await Promise.all([
            typesQ,
            roomsQ,
          ]);
          typeRows = Array.isArray(typesData) ? typesData : typeRows;
          roomRows = Array.isArray(roomsData) ? roomsData : roomRows;
        } catch (fbErr) {
          console.warn('RoomTypesPanel fallback failed', fbErr);
        }
      }

      const normalizedTypes = typeRows.map(normalizeRoomType);
      const normalizedRooms = roomRows.map(normalizeRoom);
      assignStats(normalizedTypes, normalizedRooms);
    } catch (error) {
      console.error('RoomTypesPanel.load error', error);
      toast({
        title: 'Erro ao carregar dados',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });

      try {
        const { supabase } = await import('@/integrations/supabase/client');
        const [{ data: typesData }, { data: roomsData }] = await Promise.all([
          (supabase as any).from('room_types').select('*').eq('hotel_id', hotelId),
          (supabase as any).from('rooms').select('*').eq('hotel_id', hotelId),
        ]);
        const normalizedTypes = Array.isArray(typesData) ? typesData.map(normalizeRoomType) : [];
        const normalizedRooms = Array.isArray(roomsData) ? roomsData.map(normalizeRoom) : [];
        assignStats(normalizedTypes, normalizedRooms);
        toast({ title: 'Dados carregados via fallback', description: 'Usando conexão direta com Supabase.' });
      } catch (fallbackError) {
        console.error('RoomTypesPanel fallback error', fallbackError);
      }
    } finally {
      setLoading(false);
    }
  }, [hotelId, assignStats, toast]);

  useEffect(() => {
    setForm(createEmptyForm(hotelId));
    setDialogOpen(false);
    // Always attempt to load types/rooms — if hotelId is empty, load all
    load();
  }, [hotelId, load]);

  const startCreate = () => {
    setForm(createEmptyForm(hotelId));
    setDialogOpen(true);
  };

  const startEdit = (item: RoomTypeItem) => {
    setForm({
      id: item.id,
      hotel_id: hotelId,
      name: item.name,
      description: item.description ?? '',
      base_price: item.basePrice ? String(item.basePrice) : '',
      max_guests: item.maxGuests ? String(item.maxGuests) : '',
      size: item.size ?? '',
      amenities: item.amenities.join('\n'),
      features: item.features.join('\n'),
      images: item.images.join('\n'),
      active: item.active,
      published: item.published,
    });
    setDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!id) return;
    if (!confirm('Excluir este tipo de quarto?')) return;
    setLoading(true);
    try {
      await functionsApi.deleteRoomType(id);
      toast({ title: 'Tipo de quarto removido' });
      await load();
    } catch (error) {
      toast({
        title: 'Erro ao excluir',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      toast({ title: 'Nome obrigatório', description: 'Informe o nome do tipo de quarto.' });
      return;
    }

    const priceValue = form.base_price.trim();
    const price = priceValue ? Number(priceValue.replace(',', '.')) : 0;
    if (!Number.isFinite(price) || price < 0) {
      toast({ title: 'Preço inválido', description: 'Informe um valor numérico válido.' });
      return;
    }

    const guestsValue = form.max_guests.trim();
    const guests = guestsValue ? Number(guestsValue) : 0;
    if (!Number.isFinite(guests) || guests <= 0) {
      toast({ title: 'Capacidade inválida', description: 'Informe o número máximo de hóspedes.' });
      return;
    }

    const payload: any = {
      id: form.id,
      hotel_id: hotelId,
      name: trimmedName,
      description: form.description.trim() || null,
      base_price: price,
      max_guests: guests,
      size: form.size.trim() || null,
      amenities: parseListInput(form.amenities),
      features: parseListInput(form.features),
      images: parseImagesInput(form.images),
      active: form.active,
      is_active: form.active,
      published: form.published,
      slug: slugPreview,
    };

    setSaving(true);
    try {
      if (form.id) {
        await functionsApi.updateRoomType(payload);
        toast({ title: 'Tipo de quarto atualizado' });
      } else {
        await functionsApi.createRoomType(payload);
        toast({ title: 'Tipo de quarto criado' });
      }
      setDialogOpen(false);
      setForm(createEmptyForm(hotelId));
      await load();
    } catch (error) {
      toast({
        title: 'Erro ao salvar tipo de quarto',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const sortedRoomTypes = useMemo(() => {
    if (roomTypes.length === 0) return [];
    return [...roomTypes].sort((a, b) => a.name.localeCompare(b.name));
  }, [roomTypes]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tipos de Quarto</CardTitle>
        <p className="text-sm text-muted-foreground">Gerencie categorias, inventário vinculado e publicação no site.</p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex gap-2">
          <Button onClick={startCreate} disabled={loading || !hotelId}>+ Novo tipo</Button>
          <Button variant="outline" onClick={load} disabled={loading || !hotelId}>
            {loading ? 'Atualizando...' : 'Atualizar'}
          </Button>
        </div>

        {!hotelId ? (
          <p className="text-sm text-muted-foreground">Selecione ou cadastre um hotel para gerenciar tipos de quarto.</p>
        ) : sortedRoomTypes.length === 0 ? (
          (() => {
            const hasReal = roomTypes.length > 0 || Object.keys(roomsByType).length > 0;
            if (!hasReal) {
              return (
                <div>
                  <div className="border rounded-lg p-4 space-y-4">
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                      <div>
                        <h3 className="text-lg font-semibold">Suíte Demo</h3>
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground mt-1">
                          <span>R$ 200,00 / noite</span>
                          <span>• 2 hóspedes</span>
                          <span>• slug: <code>suite-demo</code></span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-2">Exemplo de tipo de quarto (dados de demonstração)</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="default">Ativo</Badge>
                        <Badge variant="outline">Publicado</Badge>
                        <Badge variant="secondary">1 quartos</Badge>
                        <Badge variant="secondary">1 ativos</Badge>
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground">Quartos vinculados: 101</p>
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">Mostrando dados de exemplo (não persistem)</p>
                </div>
              );
            }
            return <p className="text-sm text-muted-foreground">Nenhum tipo de quarto cadastrado ainda.</p>;
          })()
        ) : (
          <div className="space-y-4">
            {sortedRoomTypes.map((type) => {
              const rooms = roomsByType[type.id] || [];
              return (
                <div key={type.id} className="border rounded-lg p-4 space-y-4">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div>
                      <h3 className="text-lg font-semibold">{type.name}</h3>
                      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground mt-1">
                        <span>{formatCurrency(type.basePrice)} / noite</span>
                        <span>• {type.maxGuests} hóspedes</span>
                        {type.size ? <span>• {type.size}</span> : null}
                        <span>• slug: <code>{type.slug}</code></span>
                      </div>
                      {type.description ? (
                        <p className="text-sm text-muted-foreground mt-2 whitespace-pre-line">{type.description}</p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={type.active ? 'default' : 'secondary'}>{type.active ? 'Ativo' : 'Inativo'}</Badge>
                      <Badge variant={type.published ? 'outline' : 'secondary'}>{type.published ? 'Publicado' : 'Rascunho'}</Badge>
                      <Badge variant="secondary">{type.roomStats.total} quartos</Badge>
                      <Badge variant="secondary">{type.roomStats.active} ativos</Badge>
                    </div>
                  </div>

                  {type.amenities.length > 0 ? (
                    <div className="flex flex-wrap gap-2 text-xs">
                      {type.amenities.map((item) => {
                        const Icon = getAmenityIcon(item);
                        const label = getAmenityLabel(item);
                        return (
                          <Badge key={item} variant="secondary" className="font-normal flex items-center gap-1">
                            <Icon className="w-3 h-3" />
                            <span>{label}</span>
                          </Badge>
                        );
                      })}
                    </div>
                  ) : null}

                  {type.features.length > 0 ? (
                    <div className="flex flex-wrap gap-2 text-xs">
                      {type.features.map((item) => (
                        <Badge key={item} variant="outline" className="font-normal">
                          {item}
                        </Badge>
                      ))}
                    </div>
                  ) : null}

                  {rooms.length > 0 ? (
                    <div className="text-xs text-muted-foreground">
                      Quartos vinculados: {rooms.map((room) => room.room_number).join(', ')}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">Nenhum quarto vinculado.</p>
                  )}

                  {type.images.length > 0 ? (
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      {type.images.map((url) => (
                        <span key={url} className="truncate max-w-[16rem]" title={url}>
                          {url}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2 justify-end">
                    <Button size="sm" variant="outline" onClick={() => startEdit(type)} disabled={loading}>Editar</Button>
                    <Button size="sm" variant="destructive" onClick={() => handleDelete(type.id)} disabled={loading}>
                      Excluir
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? 'Editar tipo de quarto' : 'Novo tipo de quarto'}</DialogTitle>
            <DialogDescription>Preencha detalhes comerciais e liste comodidades para este tipo de quarto.</DialogDescription>
          </DialogHeader>

          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              handleSubmit();
            }}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Nome</Label>
                <Input value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} />
                <p className="text-xs text-muted-foreground">Slug sugerido: <code>{slugPreview || 'n/a'}</code></p>
              </div>
              <div className="space-y-2">
                <Label>Preço base (R$)</Label>
                <Input
                  value={form.base_price}
                  inputMode="decimal"
                  onChange={(event) => setForm((prev) => ({ ...prev, base_price: event.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Máximo de hóspedes</Label>
                <Input
                  value={form.max_guests}
                  inputMode="numeric"
                  onChange={(event) => setForm((prev) => ({ ...prev, max_guests: event.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Tamanho / metragem</Label>
                <Input value={form.size} onChange={(event) => setForm((prev) => ({ ...prev, size: event.target.value }))} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Descrição</Label>
              <Textarea
                value={form.description}
                rows={4}
                onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Comodidades</Label>
                <AmenityPicker
                  value={form.amenities ? form.amenities.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean) : []}
                  onChange={(next) => setForm((prev) => ({ ...prev, amenities: next.map((k) => getAmenityLabel(k)).join(', ') }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Diferenciais / features</Label>
                <Textarea
                  value={form.features}
                  rows={4}
                  onChange={(event) => setForm((prev) => ({ ...prev, features: event.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Imagens (URLs, uma por linha)</Label>
              <Textarea
                value={form.images}
                rows={4}
                onChange={(event) => setForm((prev) => ({ ...prev, images: event.target.value }))}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <Label className="text-sm font-medium">Ativo</Label>
                  <p className="text-xs text-muted-foreground">Permite usar este tipo em reservas e quartos.</p>
                </div>
                <Switch checked={form.active} onCheckedChange={(value) => setForm((prev) => ({ ...prev, active: !!value }))} />
              </div>
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <Label className="text-sm font-medium">Publicado</Label>
                  <p className="text-xs text-muted-foreground">Exibe este tipo no site público.</p>
                </div>
                <Switch checked={form.published} onCheckedChange={(value) => setForm((prev) => ({ ...prev, published: !!value }))} />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Salvando...' : form.id ? 'Salvar alterações' : 'Criar tipo'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

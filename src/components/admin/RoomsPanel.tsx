import { useCallback, useEffect, useMemo, useState } from 'react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import functionsApi from '@/lib/functionsApi';
import { useToast } from '@/hooks/use-toast';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface RoomTypeOption {
  id: string;
  name: string;
}

interface RoomItem {
  id: string;
  hotel_id: string;
  room_type_id: string | null;
  room_number: string;
  floor: number | null;
  is_active: boolean;
}

interface RoomForm {
  id?: string;
  hotel_id: string;
  room_type_id: string;
  room_number: string;
  floor: string;
  is_active: boolean;
}

const normalizeRoomType = (row: any): RoomTypeOption => ({
  id: row.id,
  name: row.name ?? 'Sem nome',
});

const normalizeRoom = (row: any): RoomItem => ({
  id: row.id,
  hotel_id: row.hotel_id,
  room_type_id: row.room_type_id ?? null,
  room_number: String(row.room_number ?? row.number ?? ''),
  floor: row.floor ?? null,
  is_active: row.is_active ?? row.active ?? true,
});

const createEmptyForm = (hotelId: string): RoomForm => ({
  hotel_id: hotelId,
  room_type_id: '',
  room_number: '',
  floor: '',
  is_active: true,
});

const PAGE_SIZE = 10;
const PAGE_WINDOW = 5;

export default function RoomsPanel({ hotelId }: { hotelId: string }) {
  const { toast } = useToast();
  const [roomTypes, setRoomTypes] = useState<RoomTypeOption[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<RoomForm>(() => createEmptyForm(hotelId));
  const [formVisible, setFormVisible] = useState(false);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    // Load room types and rooms. If hotelId is not provided, fetch all.
    setLoading(true);
    try {
      const [typesResponse, roomsResponse] = await Promise.all([
        functionsApi.getRoomTypes(hotelId || undefined),
        functionsApi.getRooms(hotelId ? { hotel_id: hotelId } : {}),
      ]);
      console.debug('RoomsPanel.load - getRoomTypes response:', typesResponse);
      console.debug('RoomsPanel.load - getRooms response:', roomsResponse);
      let typeRows = Array.isArray(typesResponse?.data) ? typesResponse.data : (Array.isArray(typesResponse) ? typesResponse : []);
      let roomRows = Array.isArray(roomsResponse?.data) ? roomsResponse.data : (Array.isArray(roomsResponse) ? roomsResponse : []);

      // If functions API returned no data or signaled error, fallback to direct Supabase read
      if ((typeRows.length === 0 && roomRows.length === 0) || (typesResponse && (typesResponse.ok === false || (typesResponse.error && !typeRows.length)))) {
        try {
          const { supabase } = await import('@/integrations/supabase/client');
          const typesQ = (supabase as any).from('room_types').select('*');
          const roomsQ = (supabase as any).from('rooms').select('*');
          if (hotelId) {
            typesQ.eq('hotel_id', hotelId);
            roomsQ.eq('hotel_id', hotelId);
          }
          const [{ data: tdata }, { data: rdata }] = await Promise.all([
            typesQ,
            roomsQ,
          ]);
          typeRows = Array.isArray(tdata) ? tdata : typeRows;
          roomRows = Array.isArray(rdata) ? rdata : roomRows;
          // Note: above eq with undefined will be ignored by Supabase SDK; using conditional ensures correct behavior
        } catch (fbErr) {
          console.warn('RoomsPanel fallback failed', fbErr);
        }
      }

      setRoomTypes(typeRows.map(normalizeRoomType));
      setRooms(roomRows.map(normalizeRoom));
      setPage(1);
    } catch (error) {
      console.error('RoomsPanel.load error', error);
      toast({
        title: 'Erro ao carregar dados',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
      try {
        const { supabase } = await import('@/integrations/supabase/client');
        const [{ data: tdata }, { data: rdata }] = await Promise.all([
          (supabase as any).from('room_types').select('*').eq('hotel_id', hotelId),
          (supabase as any).from('rooms').select('*').eq('hotel_id', hotelId),
        ]);
        if (Array.isArray(tdata)) setRoomTypes(tdata.map(normalizeRoomType));
        if (Array.isArray(rdata)) setRooms(rdata.map(normalizeRoom));
        toast({
          title: 'Dados carregados via fallback',
          description: 'Usando conexão direta com Supabase.',
        });
      } catch (fallbackError) {
        console.error('RoomsPanel fallback error', fallbackError);
      }
    } finally {
      setLoading(false);
    }
  }, [hotelId, toast]);

  useEffect(() => {
    const nextTotalPages = Math.max(1, Math.ceil(rooms.length / PAGE_SIZE));
    if (page > nextTotalPages) {
      setPage(nextTotalPages);
    }
  }, [rooms, page]);

  useEffect(() => {
    setForm(createEmptyForm(hotelId));
    setFormVisible(false);
    // Always attempt to load rooms/types — if hotelId is empty, load all
    load();
  }, [hotelId, load]);

  const handleStartCreate = () => {
    setForm(createEmptyForm(hotelId));
    setFormVisible(true);
  };

  const handleStartEdit = (room: RoomItem) => {
    setForm({
      id: room.id,
      hotel_id: room.hotel_id,
      room_type_id: room.room_type_id ?? '',
      room_number: room.room_number,
      floor: room.floor !== null && room.floor !== undefined ? String(room.floor) : '',
      is_active: !!room.is_active,
    });
    setFormVisible(true);
  };

  const handleCancel = () => {
    setForm(createEmptyForm(hotelId));
    setFormVisible(false);
  };

  const handleSave = async () => {
    const numberValue = form.room_number.trim();
    if (!numberValue) {
      toast({ title: 'Número é obrigatório', description: 'Informe o número/identificador do quarto.' });
      return;
    }

    const payload: any = {
      id: form.id,
      hotel_id: hotelId,
      room_type_id: form.room_type_id || null,
      room_number: numberValue,
      number: numberValue,
      floor: form.floor.trim() ? Number(form.floor) : null,
      is_active: form.is_active,
    };

    if (payload.floor !== null && !Number.isFinite(payload.floor)) {
      toast({ title: 'Andar inválido', description: 'Use apenas números inteiros para o andar.', variant: 'destructive' });
      return;
    }

    setLoading(true);
    try {
      if (form.id) {
        await functionsApi.updateRoom(payload);
        toast({ title: 'Quarto atualizado' });
      } else {
        await functionsApi.createRoom(payload);
        toast({ title: 'Quarto criado' });
      }
      handleCancel();
      await load();
    } catch (error) {
      toast({
        title: 'Erro ao salvar quarto',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (id?: string) => {
    if (!id) return;
    if (!confirm('Excluir quarto?')) return;
    setLoading(true);
    try {
      await functionsApi.deleteRoom(id);
      toast({ title: 'Quarto removido' });
      if (form.id === id) {
        handleCancel();
      }
      await load();
    } catch (error) {
      toast({
        title: 'Erro ao excluir quarto',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const roomTypeMap = useMemo(() => {
    const map = new Map<string, string>();
    roomTypes.forEach((type) => map.set(type.id, type.name));
    return map;
  }, [roomTypes]);

  // Debug UI component for fetching endpoints
  function DebugButtons() {
    const [debugOut, setDebugOut] = useState<string>('');
    const [dbgLoading, setDbgLoading] = useState(false);

    const runFunctions = async () => {
      setDbgLoading(true);
      try {
        const r = await functionsApi.getRooms({ hotel_id: hotelId });
        const t = await functionsApi.getRoomTypes(hotelId || undefined);
        setDebugOut(JSON.stringify({ rooms: r, room_types: t }, null, 2));
      } catch (e:any) {
        setDebugOut('Error: ' + (e?.message || String(e)));
      } finally { setDbgLoading(false); }
    };

    const runSupabase = async () => {
      setDbgLoading(true);
      try {
        const [{ data: tdata }, { data: rdata }] = await Promise.all([
          (supabase as any).from('room_types').select('*').eq(hotelId ? 'hotel_id' : '1', hotelId ? hotelId : undefined),
          (supabase as any).from('rooms').select('*').eq(hotelId ? 'hotel_id' : '1', hotelId ? hotelId : undefined),
        ]);
        setDebugOut(JSON.stringify({ rooms: rdata, room_types: tdata }, null, 2));
      } catch (e:any) {
        setDebugOut('Error: ' + (e?.message || String(e)));
      } finally { setDbgLoading(false); }
    };

    return (
      <div className="flex items-center gap-2">
        <Button size="sm" variant="ghost" onClick={runFunctions} disabled={dbgLoading}>Debug Functions</Button>
        <Button size="sm" variant="ghost" onClick={runSupabase} disabled={dbgLoading}>Debug Supabase</Button>
        {debugOut && (
          <pre className="mt-2 max-h-48 overflow-auto text-xs bg-muted p-2 rounded w-full">{debugOut}</pre>
        )}
      </div>
    );
  }

  const totalRooms = rooms.length;
  const totalPages = Math.max(1, Math.ceil(totalRooms / PAGE_SIZE));
  const visibleRooms = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return rooms.slice(start, start + PAGE_SIZE);
  }, [rooms, page]);

  const displayStart = totalRooms === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const displayEnd = Math.min(page * PAGE_SIZE, totalRooms);

  const paginationRange = useMemo(() => {
    if (totalPages <= PAGE_WINDOW) {
      return Array.from({ length: totalPages }, (_, index) => index + 1);
    }
    const halfWindow = Math.floor(PAGE_WINDOW / 2);
    let start = Math.max(1, page - halfWindow);
    let end = start + PAGE_WINDOW - 1;
    if (end > totalPages) {
      end = totalPages;
      start = end - PAGE_WINDOW + 1;
    }
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }, [page, totalPages]);

  const showStartEllipsis = paginationRange.length > 0 && paginationRange[0] > 1;
  const showEndEllipsis = paginationRange.length > 0 && paginationRange[paginationRange.length - 1] < totalPages;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quartos</CardTitle>
        <p className="text-sm text-muted-foreground">Gerencie os quartos individuais e seu status.</p>
      </CardHeader>
      <CardContent>
        <div className="flex gap-2 mb-4">
          <Button onClick={handleStartCreate} disabled={loading}>+ Novo Quarto</Button>
          <Button variant="outline" onClick={load} disabled={loading}>Atualizar</Button>
          {/* Debug controls */}
          <div className="ml-auto flex items-center gap-2">
            <DebugButtons />
          </div>
        </div>

        {formVisible && (
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div>
              <Label>Número</Label>
              <Input
                value={form.room_number}
                onChange={(event) => setForm((prev) => ({ ...prev, room_number: event.target.value }))}
              />
            </div>
            <div>
              <Label>Tipo</Label>
              <Select
                value={form.room_type_id}
                onValueChange={(value) => setForm((prev) => ({ ...prev, room_type_id: value === '__none' ? '' : value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">Sem tipo</SelectItem>
                  {roomTypes.map((type) => (
                    <SelectItem key={type.id} value={type.id}>
                      {type.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Ativo</Label>
              <Select
                value={form.is_active ? 'true' : 'false'}
                onValueChange={(value) => setForm((prev) => ({ ...prev, is_active: value === 'true' }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">Sim</SelectItem>
                  <SelectItem value="false">Não</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Andar</Label>
              <Input
                type="number"
                value={form.floor}
                onChange={(event) => setForm((prev) => ({ ...prev, floor: event.target.value }))}
              />
            </div>
            <div className="col-span-3 flex gap-2">
              <Button onClick={handleSave} disabled={loading}>
                {form.id ? 'Salvar' : 'Criar'}
              </Button>
              <Button variant="outline" onClick={handleCancel} disabled={loading}>
                Cancelar
              </Button>
            </div>
          </div>
        )}

        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th>Número</th>
                <th>Tipo</th>
                <th>Andar</th>
                <th>Ativo</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visibleRooms.length === 0 ? (
                (() => {
                  const hasReal = rooms.length > 0 || roomTypes.length > 0;
                  if (!hasReal) {
                    // show sample placeholder data for testing
                    const SAMPLE_TYPES = [{ id: '__sample_type', name: 'Suíte Demo' }];
                    const SAMPLE_ROOMS = [{ id: '__sample_room_1', hotel_id: '', room_type_id: '__sample_type', room_number: '101', floor: 1, is_active: true }];
                    return (
                      <>
                        <tr>
                          <td className="py-2">101</td>
                          <td>Suíte Demo</td>
                          <td>1</td>
                          <td>Sim</td>
                          <td className="text-right">
                            <Button variant="ghost" disabled size="sm">Editar</Button>
                            <Button variant="link" disabled size="sm">Excluir</Button>
                          </td>
                        </tr>
                        <tr>
                          <td colSpan={5} className="py-4 text-center text-sm text-muted-foreground">Mostrando dados de exemplo (não persistem)</td>
                        </tr>
                      </>
                    );
                  }
                  return (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-sm text-muted-foreground">
                        Nenhum quarto cadastrado.
                      </td>
                    </tr>
                  );
                })()
              ) : (
                visibleRooms.map((room) => (
                  <tr key={room.id} className="border-t">
                    <td className="py-2">{room.room_number}</td>
                    <td>{room.room_type_id ? roomTypeMap.get(room.room_type_id) || '-' : '-'}</td>
                    <td>{room.floor ?? '-'}</td>
                    <td>{room.is_active ? 'Sim' : 'Não'}</td>
                    <td className="text-right">
                      <Button variant="ghost" onClick={() => handleStartEdit(room)} disabled={loading}>
                        Editar
                      </Button>
                      <Button variant="link" onClick={() => handleRemove(room.id)} disabled={loading}>
                        Excluir
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {totalRooms === 0
              ? 'Nenhum quarto cadastrado.'
              : `Mostrando ${displayStart}-${displayEnd} de ${totalRooms} quarto${totalRooms === 1 ? '' : 's'}.`}
          </p>

          {totalRooms > 0 && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page === 1}
                className="flex items-center gap-1"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Anterior</span>
                <span className="sm:hidden">Voltar</span>
              </Button>

              {showStartEllipsis && (
                <span className="px-1 text-sm text-muted-foreground">…</span>
              )}

              {paginationRange.map((pageNumber) => (
                <Button
                  key={pageNumber}
                  variant={pageNumber === page ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setPage(pageNumber)}
                >
                  {pageNumber}
                </Button>
              ))}

              {showEndEllipsis && (
                <span className="px-1 text-sm text-muted-foreground">…</span>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page === totalPages}
                className="flex items-center gap-1"
              >
                <span className="hidden sm:inline">Próxima</span>
                <span className="sm:hidden">Avançar</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

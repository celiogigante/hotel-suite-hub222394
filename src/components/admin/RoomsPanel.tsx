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

export default function RoomsPanel({ hotelId }: { hotelId: string }) {
  const { toast } = useToast();
  const [roomTypes, setRoomTypes] = useState<RoomTypeOption[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<RoomForm>(() => createEmptyForm(hotelId));
  const [formVisible, setFormVisible] = useState(false);

  const load = useCallback(async () => {
    if (!hotelId) return;
    setLoading(true);
    try {
      const [typesResponse, roomsResponse] = await Promise.all([
        functionsApi.getRoomTypes(hotelId),
        functionsApi.getRooms({ hotel_id: hotelId }),
      ]);
      const typeRows = Array.isArray(typesResponse?.data) ? typesResponse.data : [];
      const roomRows = Array.isArray(roomsResponse?.data) ? roomsResponse.data : [];
      setRoomTypes(typeRows.map(normalizeRoomType));
      setRooms(roomRows.map(normalizeRoom));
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
    setForm(createEmptyForm(hotelId));
    setFormVisible(false);
    if (hotelId) {
      load();
    }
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
              {rooms.map((room) => (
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
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

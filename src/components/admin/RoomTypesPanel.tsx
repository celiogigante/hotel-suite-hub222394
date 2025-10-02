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

interface RoomTypeItem {
  id: string;
  hotel_id: string;
  name: string;
  description: string | null;
  price: number;
  capacity: number;
  beds: number | null;
  active: boolean;
}

interface RoomTypeForm {
  id?: string;
  hotel_id: string;
  name: string;
  description: string;
  price: string;
  capacity: string;
  beds: string;
  active: boolean;
}

const normalizeRoomType = (row: any): RoomTypeItem => ({
  id: row.id,
  hotel_id: row.hotel_id,
  name: row.name ?? '',
  description: row.description ?? '',
  price: Number(row.base_price ?? row.price ?? 0),
  capacity: Number(row.max_guests ?? row.capacity ?? 0),
  beds: row.beds ?? row.bed_count ?? null,
  active: row.is_active ?? row.active ?? true,
});

const createEmptyForm = (hotelId: string): RoomTypeForm => ({
  hotel_id: hotelId,
  name: '',
  description: '',
  price: '',
  capacity: '',
  beds: '',
  active: true,
});

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number.isFinite(value) ? value : 0);

export default function RoomTypesPanel({ hotelId }: { hotelId: string }) {
  const { toast } = useToast();
  const [items, setItems] = useState<RoomTypeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<RoomTypeForm>(() => createEmptyForm(hotelId));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formVisible, setFormVisible] = useState(false);

  const load = useCallback(async () => {
    if (!hotelId) return;
    setLoading(true);
    try {
      const res = await functionsApi.getRoomTypes(hotelId);
      const rows = Array.isArray(res?.data) ? res.data : [];
      setItems(rows.map(normalizeRoomType));
    } catch (error) {
      toast({
        title: 'Erro ao carregar tipos de quarto',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [hotelId, toast]);

  useEffect(() => {
    setForm(createEmptyForm(hotelId));
    setEditingId(null);
    setFormVisible(false);
    if (hotelId) {
      load();
    }
  }, [hotelId, load]);

  const handleStartCreate = () => {
    setForm(createEmptyForm(hotelId));
    setEditingId(null);
    setFormVisible(true);
  };

  const handleStartEdit = (row: RoomTypeItem) => {
    setEditingId(row.id);
    setForm({
      id: row.id,
      hotel_id: row.hotel_id,
      name: row.name,
      description: row.description ?? '',
      price: row.price ? String(row.price) : '',
      capacity: row.capacity ? String(row.capacity) : '',
      beds: row.beds !== null && row.beds !== undefined ? String(row.beds) : '',
      active: !!row.active,
    });
    setFormVisible(true);
  };

  const handleCancel = () => {
    setForm(createEmptyForm(hotelId));
    setEditingId(null);
    setFormVisible(false);
  };

  const parseNumber = (value: string, fallback: number) => {
    if (!value.trim()) return fallback;
    const num = Number(value.replace(',', '.'));
    return Number.isFinite(num) ? num : fallback;
  };

  const handleSave = async () => {
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      toast({ title: 'Nome é obrigatório', description: 'Informe um nome para o tipo de quarto.' });
      return;
    }

    const payload: any = {
      id: editingId ?? undefined,
      hotel_id: hotelId,
      name: trimmedName,
      description: form.description.trim() || null,
      price: parseNumber(form.price, 0),
      capacity: parseNumber(form.capacity, 1),
      active: form.active,
    };

    const bedsValue = form.beds.trim();
    if (bedsValue) {
      payload.beds = parseNumber(bedsValue, 0);
    }

    setLoading(true);
    try {
      if (editingId) {
        await functionsApi.updateRoomType(payload);
        toast({ title: 'Tipo de quarto atualizado' });
      } else {
        await functionsApi.createRoomType(payload);
        toast({ title: 'Tipo de quarto criado' });
      }
      handleCancel();
      await load();
    } catch (error) {
      toast({
        title: 'Erro ao salvar',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (id?: string) => {
    if (!id) return;
    if (!confirm('Excluir tipo de quarto?')) return;
    setLoading(true);
    try {
      await functionsApi.deleteRoomType(id);
      toast({ title: 'Tipo de quarto removido' });
      if (editingId === id) {
        handleCancel();
      }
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

  const tableItems = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        priceLabel: formatCurrency(item.price),
      })),
    [items],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tipos de Quarto</CardTitle>
        <p className="text-sm text-muted-foreground">Gerencie categorias de quartos, capacidade e preço padrão.</p>
      </CardHeader>
      <CardContent>
        <div className="flex gap-2 mb-4">
          <Button onClick={handleStartCreate} disabled={loading}>+ Novo Tipo</Button>
          <Button variant="outline" onClick={load} disabled={loading}>Atualizar</Button>
        </div>

        {formVisible && (
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <Label>Nome</Label>
              <Input
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
              />
            </div>
            <div>
              <Label>Preço base (R$)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(event) => setForm((prev) => ({ ...prev, price: event.target.value }))}
              />
            </div>
            <div>
              <Label>Máx. hóspedes</Label>
              <Input
                type="number"
                min="1"
                step="1"
                value={form.capacity}
                onChange={(event) => setForm((prev) => ({ ...prev, capacity: event.target.value }))}
              />
            </div>
            <div>
              <Label>Leitos</Label>
              <Input
                type="number"
                min="0"
                step="1"
                value={form.beds}
                onChange={(event) => setForm((prev) => ({ ...prev, beds: event.target.value }))}
              />
            </div>
            <div className="col-span-2">
              <Label>Descrição</Label>
              <Input
                value={form.description}
                onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
              />
            </div>
            <div className="col-span-2">
              <Label>Ativo</Label>
              <Select
                value={form.active ? 'true' : 'false'}
                onValueChange={(value) => setForm((prev) => ({ ...prev, active: value === 'true' }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">Sim</SelectItem>
                  <SelectItem value="false">Não</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 flex gap-2">
              <Button onClick={handleSave} disabled={loading}>
                {editingId ? 'Salvar' : 'Criar'}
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
                <th>Nome</th>
                <th>Preço</th>
                <th>Capacidade</th>
                <th>Leitos</th>
                <th>Ativo</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {tableItems.map((item) => (
                <tr key={item.id} className="border-t">
                  <td className="py-2">{item.name}</td>
                  <td>{item.priceLabel}</td>
                  <td>{item.capacity || '-'}</td>
                  <td>{item.beds ?? '-'}</td>
                  <td>{item.active ? 'Sim' : 'Não'}</td>
                  <td className="text-right">
                    <Button variant="ghost" onClick={() => handleStartEdit(item)} disabled={loading}>
                      Editar
                    </Button>
                    <Button variant="link" onClick={() => handleRemove(item.id)} disabled={loading}>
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

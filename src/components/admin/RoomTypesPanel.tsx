import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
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
  .replace(/\s+/g, '-')</n
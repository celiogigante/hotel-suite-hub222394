import type React from 'react';
import {
  Wifi,
  Car,
  Coffee,
  Utensils,
  Bath,
  Bed,
  Users,
  Tv,
  Snowflake,
  Shield,
  Waves,
  Dumbbell,
  Trees,
  Ship,
  CigaretteOff,
  ShowerHead,
  BatteryCharging,
  Baby,
  Dog,
  Wine,
  Fan,
} from 'lucide-react';

export type AmenityOption = {
  key: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
};

export const AMENITIES: AmenityOption[] = [
  { key: 'wifi_free', label: 'Wi‑Fi Gratuito', Icon: Wifi },
  { key: 'wifi_premium', label: 'Wi‑Fi Premium', Icon: Wifi },
  { key: 'parking', label: 'Estacionamento', Icon: Car },
  { key: 'room_service', label: 'Room Service', Icon: Utensils },
  { key: 'spa', label: 'Spa', Icon: ShowerHead },
  { key: 'ocean_view', label: 'Vista Oceano', Icon: Waves },
  { key: 'bathtub', label: 'Banheira', Icon: Bath },
  { key: 'hydro_bath', label: 'Banheira de hidro', Icon: Bath },
  { key: 'minibar', label: 'Minibar incluído', Icon: Coffee },
  { key: 'tv', label: 'TV', Icon: Tv },
  { key: 'smart_tv', label: 'TV Smart', Icon: Tv },
  { key: 'ac', label: 'Ar‑condicionado', Icon: Snowflake },
  { key: 'safe', label: 'Cofre', Icon: Shield },
  { key: 'balcony', label: 'Varanda', Icon: Trees },
  { key: 'pool', label: 'Piscina', Icon: Waves },
  { key: 'gym', label: 'Academia', Icon: Dumbbell },
  { key: 'sea_transfer', label: 'Transfer marítimo', Icon: Ship },
  { key: 'no_smoke', label: 'Não fumante', Icon: CigaretteOff },
  { key: 'king_bed', label: 'Cama king', Icon: Bed },
  { key: 'max_2p', label: 'Até 2 pessoas', Icon: Users },
  { key: 'max_4p', label: 'Até 4 pessoas', Icon: Users },
  { key: 'breakfast', label: 'Café da manhã', Icon: Coffee },
  { key: 'power_backup', label: 'Energia reserva', Icon: BatteryCharging },
  { key: 'baby_crib', label: 'Berço disponível', Icon: Baby },
  { key: 'pet_friendly', label: 'Pet friendly', Icon: Dog },
  { key: 'wine', label: 'Adega / Vinho', Icon: Wine },
  { key: 'fan', label: 'Ventilador', Icon: Fan },
];

const byKey: Record<string, AmenityOption> = Object.fromEntries(AMENITIES.map((a) => [a.key, a]));

const normalize = (s: string) => s
  .normalize('NFD')
  .replace(/\p{Diacritic}/gu, '')
  .replace(/[\s_\-–—]/g, '')
  .toLowerCase();

export const findAmenity = (value: string): AmenityOption | null => {
  if (!value) return null;
  const key = value.trim();
  if (byKey[key]) return byKey[key];
  const n = normalize(key);
  for (const a of AMENITIES) {
    if (normalize(a.label) === n) return a;
  }
  for (const a of AMENITIES) {
    const na = normalize(a.label);
    if (na.includes(n) || n.includes(na)) return a;
  }
  return null;
};

export const getAmenityIcon = (value: string) => (findAmenity(value)?.Icon) || Car;
export const getAmenityLabel = (value: string) => (findAmenity(value)?.label) || value;

export const normalizeAmenityKeys = (values: string[]): string[] => {
  return values
    .map((v) => (findAmenity(v)?.key || v))
    .filter((v, i, arr) => !!v && arr.indexOf(v) === i);
};

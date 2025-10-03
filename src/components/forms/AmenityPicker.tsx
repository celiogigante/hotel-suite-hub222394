import { useMemo, useState } from 'react';
import { AMENITIES, AmenityOption, findAmenity, getAmenityLabel } from '@/lib/amenities';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Check, ChevronsUpDown, X } from 'lucide-react';

export type AmenityPickerProps = {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  className?: string;
};

const toKey = (v: string) => findAmenity(v)?.key || v;

export default function AmenityPicker({ value, onChange, placeholder = 'Selecionar comodidades', className }: AmenityPickerProps) {
  const [open, setOpen] = useState(false);
  const selectedKeys = useMemo(() => Array.from(new Set((value || []).map(toKey))), [value]);

  const toggle = (opt: AmenityOption) => {
    const key = opt.key;
    const exists = selectedKeys.includes(key);
    const next = exists ? selectedKeys.filter((k) => k !== key) : [...selectedKeys, key];
    onChange(next);
  };

  const remove = (key: string) => onChange(selectedKeys.filter((k) => k !== key));

  return (
    <div className={className}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between">
            <span className="truncate text-left">
              {selectedKeys.length === 0 ? placeholder : `${selectedKeys.length} selecionada(s)`}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
          <Command>
            <CommandInput placeholder="Buscar comodidades..." />
            <CommandEmpty>Nenhuma opção.</CommandEmpty>
            <CommandList>
              <CommandGroup>
                {AMENITIES.map((opt) => (
                  <CommandItem key={opt.key} onSelect={() => toggle(opt)} className="gap-2">
                    <opt.Icon className="h-4 w-4" />
                    <span>{opt.label}</span>
                    <Check className={`ml-auto h-4 w-4 ${selectedKeys.includes(opt.key) ? 'opacity-100' : 'opacity-0'}`} />
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {selectedKeys.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {selectedKeys.map((key) => {
            const opt = findAmenity(key);
            const Icon = opt?.Icon;
            return (
              <Badge key={key} variant="secondary" className="flex items-center gap-1">
                {Icon ? <Icon className="w-3 h-3" /> : null}
                <span>{getAmenityLabel(key)}</span>
                <button type="button" onClick={() => remove(key)} aria-label={`Remover ${getAmenityLabel(key)}`} className="ml-1 rounded hover:bg-muted/50">
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            );
          })}
        </div>
      )}
    </div>
  );
}

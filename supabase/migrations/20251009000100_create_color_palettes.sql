-- Create color_palettes table to store theme tokens per hotel
create table if not exists public.color_palettes (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  name text not null,
  tokens jsonb not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep only one default per hotel
create unique index if not exists color_palettes_unique_default
  on public.color_palettes(hotel_id)
  where is_default = true;

-- Index for faster lookups
create index if not exists color_palettes_hotel_idx on public.color_palettes(hotel_id);

-- Row Level Security
alter table public.color_palettes enable row level security;

-- Allow anyone to read palettes (public theming)
create policy if not exists "Allow read color palettes to all"
  on public.color_palettes for select
  using (true);

-- Writes are restricted; typical app uses Edge Functions with service role which bypass RLS
create policy if not exists "Restrict inserts to authenticated"
  on public.color_palettes for insert
  with check (auth.role() = 'authenticated');

create policy if not exists "Restrict updates to authenticated"
  on public.color_palettes for update
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy if not exists "Restrict deletes to authenticated"
  on public.color_palettes for delete
  using (auth.role() = 'authenticated');

-- Trigger to maintain updated_at
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger color_palettes_set_updated_at
before update on public.color_palettes
for each row execute procedure public.set_updated_at();

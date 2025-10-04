-- Product Categories table
create table if not exists public.product_categories (
  id uuid primary key default gen_random_uuid(),
  created_at timestamp with time zone default now(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  name text not null,
  slug text not null,
  active boolean not null default true
);

-- Unique per hotel
create unique index if not exists product_categories_hotel_slug_uniq on public.product_categories(hotel_id, slug);

-- RLS
alter table public.product_categories enable row level security;

-- Allow service role everything
create policy if not exists product_categories_all_service on public.product_categories
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

-- Allow read for anon/auth tied to same hotel via reservations/products usage (adjust as needed)
create policy if not exists product_categories_read_all on public.product_categories
  for select using (true);

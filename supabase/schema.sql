-- ============================================================
-- Adarsh Saree Ghar — Supabase database setup
-- Supabase Dashboard > SQL Editor me ye poora file paste karke
-- "Run" dabao. Sirf ek baar chalana hai.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Products ----------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in
    ('Saree', 'Wedding Saree', 'Lehenga', 'Burkha', 'Ladies Wear')),
  description text not null default '',
  image_url text,
  mrp numeric(12,2) not null check (mrp >= 0),
  price numeric(12,2) not null check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Orders ----------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  customer_name text not null,
  mobile text not null,
  address text not null default '',
  pincode text not null default '',
  delivery_type text not null check (delivery_type in ('delivery', 'pickup')),
  payment_method text not null check (payment_method in ('upi', 'cod')),
  subtotal numeric(12,2) not null,
  delivery_charge numeric(12,2) not null default 0,
  total numeric(12,2) not null,
  status text not null default 'New Order',
  payment_verified boolean not null default false,
  upi_txn_id text,
  courier_company text,
  tracking_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price numeric(12,2) not null,
  quantity integer not null check (quantity > 0)
);

-- ---------- Settings (ek hi row, id = 1) ----------
create table if not exists public.settings (
  id integer primary key check (id = 1),
  delivery_charge numeric(12,2) not null default 60,
  free_delivery_above numeric(12,2) not null default 999,
  announcement text not null default
    'Fixed Rate, Sabse Kam Daam — har product par ek hi daam, koi bargaining nahi!'
);

insert into public.settings (id) values (1)
on conflict (id) do nothing;

-- ---------- Row Level Security ----------
-- Public (anon) sirf active products aur settings PADH sakta hai.
-- Saari writing website ke server API se service-role key se hoti hai,
-- isliye public ke liye koi insert/update/delete policy nahi hai.
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.settings enable row level security;

drop policy if exists "public read active products" on public.products;
create policy "public read active products"
  on public.products for select
  to anon, authenticated
  using (active = true);

drop policy if exists "public read settings" on public.settings;
create policy "public read settings"
  on public.settings for select
  to anon, authenticated
  using (true);

-- orders / order_items par jaan-bujh kar koi public policy nahi hai.
-- Customer order sirf server API (service role) se banta hai, aur
-- order tracking bhi API order code + mobile match karke deta hai.

-- ---------- Storage: product photos ----------
-- Bucket 'product-images' (public read). Agar ye insert fail ho to
-- Supabase Dashboard > Storage > New bucket me manually banao:
-- name = product-images, Public bucket = ON.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "public read product images" on storage.objects;
create policy "public read product images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'product-images');

-- Photo upload/delete sirf server API (service role) se hota hai,
-- isliye public upload policy nahi di gayi hai.

-- Fixit28 Versi 1 - L1: Tabel, Enum, Constraint, Index, dan Aktifkan RLS
create extension if not exists "pgcrypto";

-- 1. Enum Role & Status Pesanan
do $$ begin
  create type public.user_role as enum ('klien', 'tukang', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum (
    'menunggu',
    'diterima',
    'survei',
    'menunggu_persetujuan',
    'disetujui',
    'dikerjakan',
    'selesai',
    'ditolak',
    'kedaluwarsa',
    'dibatalkan'
  );
exception when duplicate_object then null; end $$;

-- 2. Profil Publik & Privat
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'klien',
  nama text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.profile_private (
  id uuid primary key references public.profiles(id) on delete cascade,
  no_hp text not null default '',
  updated_at timestamptz not null default now()
);

-- 3. Data Mitra Tukang
create table if not exists public.tukang (
  id uuid primary key references public.profiles(id) on delete cascade,
  keahlian text[] not null default '{}',
  lat double precision,
  lng double precision,
  tarif integer not null default 0 check (tarif >= 0),
  siap boolean not null default false,
  disetujui boolean not null default false,
  foto text,
  updated_at timestamptz not null default now()
);

-- 4. Pesanan Utama & Detail Privat Pesanan
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  klien uuid not null references public.profiles(id) on delete restrict,
  tukang uuid references public.tukang(id) on delete set null,
  layanan text not null,
  status public.order_status not null default 'menunggu',
  darurat boolean not null default false,
  jadwal timestamptz,
  lat_kira numeric(6,2) not null check (lat_kira = round(lat_kira, 2)),
  lng_kira numeric(6,2) not null check (lng_kira = round(lng_kira, 2)),
  expires_at timestamptz not null,
  app_fee integer not null default 0 check (app_fee >= 0),
  klien_bayar boolean not null default false,
  tukang_terima boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_private (
  order_id uuid primary key references public.orders(id) on delete cascade,
  alamat text not null,
  lat double precision not null,
  lng double precision not null,
  catatan text not null default ''
);

-- 5. Foto Kerusakan & Bukti Kerja
create table if not exists public.order_photos (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null,
  keterangan text not null default '',
  created_at timestamptz not null default now()
);

-- 6. Chat per Pesanan
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  isi text not null default '',
  foto_path text,
  created_at timestamptz not null default now()
);

-- 7. Penawaran Harga Tukang & Rincian Material
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  tukang_id uuid not null references public.tukang(id) on delete cascade,
  harga_jasa integer not null default 0 check (harga_jasa >= 0),
  sumber_material text not null default 'beli_sendiri',
  catatan text not null default '',
  status text not null default 'menunggu' check (status in ('menunggu', 'disetujui', 'ditolak')),
  created_at timestamptz not null default now()
);

create table if not exists public.quote_items (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id) on delete cascade,
  nama text not null,
  ukuran text not null default '',
  jumlah numeric(10,2) not null default 1 check (jumlah > 0),
  perkiraan_harga integer not null default 0 check (perkiraan_harga >= 0)
);

-- 8. Ulasan & Rating Pesanan Selesai
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  klien_id uuid not null references public.profiles(id) on delete cascade,
  tukang_id uuid not null references public.tukang(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  komentar text not null default '',
  created_at timestamptz not null default now()
);

-- 9. Index Pencarian & Performa
create index if not exists idx_tukang_siap_disetujui on public.tukang (disetujui, siap);
create index if not exists idx_tukang_keahlian on public.tukang using gin (keahlian);
create index if not exists idx_orders_klien on public.orders (klien, created_at desc);
create index if not exists idx_orders_tukang on public.orders (tukang, status, created_at desc);
create index if not exists idx_orders_status_expires on public.orders (status, expires_at);
create index if not exists idx_order_photos_order on public.order_photos (order_id, created_at);
create index if not exists idx_messages_order on public.messages (order_id, created_at);
create index if not exists idx_quotes_order on public.quotes (order_id, created_at desc);
create index if not exists idx_quote_items_quote on public.quote_items (quote_id);
create index if not exists idx_reviews_tukang on public.reviews (tukang_id, created_at desc);

-- 10. Aktifkan Row Level Security di Semua Tabel (Policy menyusul di L2)
alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.tukang enable row level security;
alter table public.orders enable row level security;
alter table public.order_private enable row level security;
alter table public.order_photos enable row level security;
alter table public.messages enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;
alter table public.reviews enable row level security;

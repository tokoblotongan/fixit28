-- Fixit28 Versi 1 - 03_rpc_lanjutan.sql. Jalankan SETELAH 01 dan 02.
-- Menggantikan 03_perbaikan.sql. Aman dijalankan ulang.
drop function if exists public.buat_pesanan(uuid,text,boolean,timestamptz,double precision,double precision,text,text);
drop function if exists public.kirim_penawaran(uuid,integer,text,jsonb);
drop function if exists public.tolak_penawaran(uuid);

-- 1. Admin bisa diatur dari dashboard/SQL Editor (di sana auth.uid() kosong)
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_admin() and new.role is distinct from old.role then
    raise exception 'Role tidak boleh diubah sendiri';
  end if;
  return new;
end;
$$;

create or replace function public.guard_tukang_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_admin() and new.disetujui is distinct from old.disetujui then
    raise exception 'Status persetujuan hanya bisa diubah admin';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- 2. Pesanan dibuat lewat fungsi: jarak, waktu habis, dan status ditentukan server
drop policy if exists "orders_insert_klien" on public.orders;
drop policy if exists "order_private_insert_klien" on public.order_private;

create or replace function public.buat_pesanan(
  p_tukang uuid, p_layanan text, p_darurat boolean, p_jadwal timestamptz,
  p_lat double precision, p_lng double precision, p_alamat text, p_catatan text default ''
) returns public.orders language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_ord public.orders;
begin
  if not exists (select 1 from public.profiles where id = v_uid and role = 'klien') then
    raise exception 'Hanya klien yang bisa memesan';
  end if;
  if length(trim(coalesce(p_alamat, ''))) < 5 then raise exception 'Alamat belum lengkap'; end if;
  if not p_darurat and (p_jadwal is null or p_jadwal < now()) then
    raise exception 'Pilih jadwal yang belum lewat';
  end if;
  if not exists (select 1 from public.cari_tukang(p_lat, p_lng, p_layanan) c where c.id = p_tukang) then
    raise exception 'Tukang tidak tersedia dalam 10 km';
  end if;

  insert into public.orders (klien, tukang, layanan, darurat, jadwal, lat_kira, lng_kira, expires_at)
  values (v_uid, p_tukang, p_layanan, p_darurat, p_jadwal,
    round(p_lat::numeric, 2), round(p_lng::numeric, 2),
    now() + case when p_darurat then interval '15 minutes' else interval '2 hours' end)
  returning * into v_ord;

  insert into public.order_private (order_id, alamat, lat, lng, catatan)
  values (v_ord.id, trim(p_alamat), p_lat, p_lng, coalesce(p_catatan, ''));
  return v_ord;
end;
$$;

-- 3. Penawaran hanya lewat fungsi, supaya tidak bisa dipalsukan atau diubah diam-diam
drop policy if exists "quotes_insert_tukang" on public.quotes;
drop policy if exists "quote_items_insert_tukang" on public.quote_items;

create or replace function public.kirim_penawaran(
  p_order_id uuid, p_harga_jasa integer, p_catatan text default '', p_items jsonb default '[]'
) returns public.quotes language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_quote public.quotes;
begin
  perform 1 from public.orders
    where id = p_order_id and tukang = v_uid and status = 'survei' for update;
  if not found then raise exception 'Penawaran hanya bisa dikirim saat survei'; end if;

  insert into public.quotes (order_id, tukang_id, harga_jasa, catatan, sumber_material)
  values (p_order_id, v_uid, p_harga_jasa, coalesce(p_catatan, ''),
    case when jsonb_array_length(coalesce(p_items, '[]'::jsonb)) > 0 then 'titip_tukang' else 'beli_sendiri' end)
  returning * into v_quote;

  insert into public.quote_items (quote_id, nama, ukuran, jumlah, perkiraan_harga)
  select v_quote.id, x.nama, coalesce(x.ukuran, ''), x.jumlah, coalesce(x.perkiraan_harga, 0)
  from jsonb_to_recordset(coalesce(p_items, '[]'::jsonb)) as x(nama text, ukuran text, jumlah numeric, perkiraan_harga integer);

  update public.orders set status = 'menunggu_persetujuan', updated_at = now() where id = p_order_id;
  return v_quote;
end;
$$;

create or replace function public.tolak_penawaran(p_order_id uuid)
returns public.orders language plpgsql security definer set search_path = '' as $$
declare
  v_ord public.orders;
begin
  perform 1 from public.orders
    where id = p_order_id and klien = auth.uid() and status = 'menunggu_persetujuan' for update;
  if not found then raise exception 'Tidak ada penawaran yang bisa ditolak'; end if;
  update public.quotes set status = 'ditolak' where order_id = p_order_id and status = 'menunggu';
  update public.orders set status = 'survei', updated_at = now() where id = p_order_id returning * into v_ord;
  return v_ord;
end;
$$;

-- Status "menunggu_persetujuan" wajib disertai penawaran
create or replace function public.guard_order_quote()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'menunggu_persetujuan' and old.status is distinct from new.status
     and not exists (select 1 from public.quotes where order_id = new.id and status = 'menunggu') then
    raise exception 'Kirim penawaran dulu';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_order_quote on public.orders;
create trigger trg_guard_order_quote before update on public.orders
  for each row execute function public.guard_order_quote();

-- 4. Foto profil tukang: bucket privat (aplikasi memakai signed URL)
insert into storage.buckets (id, name, public) values ('foto-tukang', 'foto-tukang', false)
on conflict (id) do update set public = false;

create or replace function public.is_tukang_disetujui(p_id text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tukang where id::text = p_id and disetujui);
$$;

drop policy if exists "foto_tukang_select" on storage.objects;
create policy "foto_tukang_select" on storage.objects for select using (
  bucket_id = 'foto-tukang' and auth.uid() is not null and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_admin()
    or public.is_tukang_disetujui((storage.foldername(name))[1])
  )
);
drop policy if exists "foto_tukang_insert" on storage.objects;
create policy "foto_tukang_insert" on storage.objects for insert with check (
  bucket_id = 'foto-tukang' and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists "foto_tukang_update" on storage.objects;
create policy "foto_tukang_update" on storage.objects for update using (
  bucket_id = 'foto-tukang' and (storage.foldername(name))[1] = auth.uid()::text
);

-- 5. Admin boleh menyetujui atau menonaktifkan tukang dari aplikasi
drop policy if exists "tukang_update_admin" on public.tukang;
create policy "tukang_update_admin" on public.tukang for update
  using (public.is_admin()) with check (public.is_admin());

-- 6. Aktifkan Realtime (tanpa ini chat dan status tidak berubah otomatis)
do $$
declare t text;
begin
  foreach t in array array['orders', 'messages'] loop
    if not exists (select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

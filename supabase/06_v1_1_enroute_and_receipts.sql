-- Fixit28 Versi 1.1 - 06_v1_1_enroute_and_receipts.sql
-- Jalankan SETELAH 01, 02, 03, 04, dan 05. Aman dijalankan ulang (idempotent).
-- Fitur: Status 'menuju_lokasi', biaya kunjungan batal mulai tahap 'menuju_lokasi',
-- kolom enroute_at & paid_at untuk Struk Digital Ganda, dan verifikasi RLS.

-- 1. Tambah nilai enum 'menuju_lokasi' setelah 'diterima'
alter type public.order_status add value if not exists 'menuju_lokasi' after 'diterima';

-- 2. Tambah kolom timestamp enroute_at & paid_at pada public.orders
alter table public.orders
  add column if not exists enroute_at timestamptz,
  add column if not exists paid_at timestamptz;

-- 3. Perbarui helper is_order_accepted_by_me agar mencakup 'menuju_lokasi'
--    (memakai ::text agar aman dijalankan dalam satu batch transaksi dengan alter type)
create or replace function public.is_order_accepted_by_me(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.orders
    where id = p_order_id
      and tukang = auth.uid()
      and status::text in (
        'diterima',
        'menuju_lokasi',
        'survei',
        'menunggu_persetujuan',
        'disetujui',
        'dikerjakan',
        'selesai'
      )
  );
$$;

-- 4. Perbarui policy profile_private_select agar no HP klien tetap terbaca tukang saat 'menuju_lokasi'
drop policy if exists "profile_private_select" on public.profile_private;
create policy "profile_private_select"
  on public.profile_private
  for select
  using (
    id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.orders o
      where o.klien = profile_private.id
        and o.tukang = auth.uid()
        and o.status::text in (
          'diterima',
          'menuju_lokasi',
          'survei',
          'menunggu_persetujuan',
          'disetujui',
          'dikerjakan',
          'selesai'
        )
    )
  );

-- 5. Perbarui RPC ubah_status_order dengan transisi:
--    menunggu -> diterima/ditolak
--    diterima -> menuju_lokasi (tanpa accept ganda klien; catat enroute_at)
--    menuju_lokasi -> survei
--    survei -> menunggu_persetujuan -> disetujui -> dikerjakan -> selesai
--    dibatalkan oleh klien/admin pada menunggu..disetujui
create or replace function public.ubah_status_order(
  p_order_id uuid,
  p_status_baru public.order_status
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ord public.orders;
  v_cur text;
  v_next text := p_status_baru::text;
begin
  if v_uid is null then raise exception 'Harus login'; end if;
  select * into v_ord from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;

  v_cur := v_ord.status::text;

  if v_cur = 'menunggu' and v_ord.expires_at < now() then
    update public.orders
      set status = 'kedaluwarsa', updated_at = now()
      where id = p_order_id
      returning * into v_ord;
    return v_ord;
  end if;

  if v_next in ('diterima', 'ditolak') and v_ord.tukang = v_uid and v_cur = 'menunggu' then
    null;
  elsif v_next = 'menuju_lokasi' and v_ord.tukang = v_uid and v_cur = 'diterima' then
    null;
  elsif v_next = 'survei' and v_ord.tukang = v_uid and v_cur = 'menuju_lokasi' then
    null;
  elsif v_next = 'menunggu_persetujuan' and v_ord.tukang = v_uid and v_cur = 'survei' then
    null;
  elsif v_next = 'disetujui' and v_ord.klien = v_uid and v_cur = 'menunggu_persetujuan' then
    update public.quotes set status = 'disetujui'
      where order_id = p_order_id and status = 'menunggu';
  elsif v_next = 'dikerjakan' and v_ord.tukang = v_uid and v_cur = 'disetujui' then
    null;
  elsif v_next = 'selesai' and v_ord.tukang = v_uid and v_cur = 'dikerjakan' then
    null;
  elsif v_next = 'dibatalkan'
    and (v_ord.klien = v_uid or public.is_admin())
    and v_cur in ('menunggu', 'diterima', 'menuju_lokasi', 'survei', 'menunggu_persetujuan', 'disetujui') then
    null;
  else
    raise exception 'Perubahan status tidak sah';
  end if;

  update public.orders
    set status = p_status_baru,
        enroute_at = case
          when v_next = 'menuju_lokasi' then coalesce(enroute_at, now())
          else enroute_at
        end,
        updated_at = now()
    where id = p_order_id
    returning * into v_ord;

  return v_ord;
end;
$$;

-- 6. Perbarui trigger biaya kunjungan: gratis pada menunggu/diterima,
--    kena Rp25.000 jika klien membatalkan mulai tahap menuju_lokasi, survei, menunggu_persetujuan, disetujui
create or replace function public.catat_biaya_kunjungan()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status::text = 'dibatalkan'
     and old.status::text in ('menuju_lokasi', 'survei', 'menunggu_persetujuan', 'disetujui')
     and auth.uid() = old.klien then
    new.biaya_kunjungan := 25000;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_biaya_kunjungan on public.orders;
create trigger trg_biaya_kunjungan
  before update on public.orders
  for each row
  execute function public.catat_biaya_kunjungan();

-- 7. Perbarui konfirmasi_bayar & konfirmasi_kunjungan untuk mengisi paid_at saat transaksi lunas
create or replace function public.konfirmasi_bayar(p_order_id uuid)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ord public.orders;
begin
  if v_uid is null then raise exception 'Harus login'; end if;
  select * into v_ord from public.orders where id = p_order_id for update;
  if not found or v_ord.status::text <> 'selesai' then
    raise exception 'Pesanan belum selesai';
  end if;

  if v_ord.klien = v_uid then
    update public.orders
      set klien_bayar = true,
          paid_at = case
            when tukang_terima then coalesce(paid_at, now())
            else paid_at
          end,
          updated_at = now()
      where id = p_order_id
      returning * into v_ord;
  elsif v_ord.tukang = v_uid then
    update public.orders
      set tukang_terima = true,
          paid_at = case
            when klien_bayar then coalesce(paid_at, now())
            else paid_at
          end,
          updated_at = now()
      where id = p_order_id
      returning * into v_ord;
  else
    raise exception 'Akses ditolak';
  end if;

  return v_ord;
end;
$$;

create or replace function public.konfirmasi_kunjungan(p_order_id uuid)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ord public.orders;
begin
  if auth.uid() is null then raise exception 'Harus login'; end if;

  update public.orders
    set kunjungan_diterima = true,
        paid_at = coalesce(paid_at, now()),
        updated_at = now()
    where id = p_order_id
      and tukang = auth.uid()
      and status::text = 'dibatalkan'
      and biaya_kunjungan > 0
    returning * into v_ord;

  if not found then
    raise exception 'Tidak ada biaya kunjungan untuk dikonfirmasi';
  end if;

  return v_ord;
end;
$$;
